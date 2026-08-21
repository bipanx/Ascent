import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { captureConfirmSchema, captureItemSchema, type CaptureItem } from "@/lib/validations/life-events";
import { completeHabit } from "@/lib/habits/complete-habit";
import { completeTask } from "@/lib/tasks/complete-task";
import { taskInputSchema } from "@/lib/validations/tasks";
import { transactionInputSchema, investmentInputSchema } from "@/lib/validations/finance";
import { noteInputSchema } from "@/lib/validations/notes";
import { checkBudgetThresholds } from "@/lib/finance/budget";
import { toMinor } from "@/lib/money";
import { detectRecurringPattern } from "@/lib/ai/capture-entity-match";

interface ConfirmResult {
  itemId: string;
  ok: boolean;
  resultType?: string;
  resultId?: string;
  error?: string;
}

const RECURRING_CHECK_TYPES = new Set(["FOOD_LOG", "HEALTH_ACTIVITY", "WATER_LOG", "MEASUREMENT"]);

function captureItemTitle(item: CaptureItem): string {
  switch (item.type) {
    case "NOTE":
      return item.title ?? item.content.slice(0, 60);
    default:
      return item.title;
  }
}

/**
 * Executes one confirmed capture item — every branch re-validates through
 * the SAME input schema a manual create form would use, never a shortcut
 * (the exact discipline already established by
 * src/app/api/ai/actions/[id]/confirm/route.ts). Types with no other
 * backing module (EVENT/FOOD_LOG/HEALTH_ACTIVITY/WATER_LOG/WAKE_EVENT/
 * SLEEP_EVENT/MEASUREMENT) fall to the default case — the LifeEvent row
 * itself is the permanent record.
 */
async function executeItem(userId: string, item: CaptureItem, lifeEventId: string): Promise<{ resultType: string; resultId: string }> {
  switch (item.type) {
    case "HABIT_COMPLETION": {
      // Never silently create a habit from a vague match (spec: "Do not
      // create another habit") — confirm hard-rejects with no real match.
      if (!item.matchedEntity || item.matchedEntity.type !== "HABIT") {
        throw new ApiError(400, "No matching habit found for this item — edit it to pick one before confirming.");
      }
      const habit = await prisma.habit.findFirst({ where: { id: item.matchedEntity.id, userId } });
      if (!habit) throw new ApiError(404, "That habit no longer exists.");
      // HabitCompletion's own @@unique([habitId,date]) is the real
      // double-completion guard — completeHabit() throws 409 if today's
      // already logged, caught by the caller's try/catch.
      await completeHabit(userId, habit.id, { status: item.status, durationMinutes: item.durationMinutes });
      return { resultType: "habit", resultId: habit.id };
    }

    case "TASK": {
      const input = taskInputSchema.parse({
        title: item.title,
        dueDate: item.dueDate ? new Date(item.dueDate) : undefined,
        priority: item.priority,
        category: item.category,
      });
      const task = await prisma.task.create({ data: { ...input, userId } });
      if (item.completed) await completeTask(userId, task.id);
      return { resultType: "task", resultId: task.id };
    }

    case "FINANCIAL_TRANSACTION": {
      if (!item.amount) throw new ApiError(400, "Missing amount — edit this item before confirming.");

      if (item.subType === "EXPENSE" || item.subType === "INCOME") {
        const input = transactionInputSchema.parse({
          type: item.subType,
          amount: item.amount,
          category: item.category ?? "Other",
          description: item.title,
          date: new Date(),
        });
        const transaction = await prisma.financialTransaction.create({ data: { ...input, userId } });
        if (transaction.type === "EXPENSE") {
          await checkBudgetThresholds(userId, transaction.category).catch((err) => console.error("budget threshold check failed", err));
        }
        return { resultType: transaction.type === "EXPENSE" ? "expense" : "income", resultId: transaction.id };
      }

      if (item.subType === "TRANSFER") {
        const input = transactionInputSchema.parse({
          type: "EXPENSE",
          amount: item.amount,
          category: "Transfer",
          description: item.title,
          date: new Date(),
        });
        const transaction = await prisma.financialTransaction.create({ data: { ...input, userId, payee: item.payee } });
        return { resultType: "expense", resultId: transaction.id };
      }

      // subType === "INVESTMENT" — increment a matched existing investment
      // (e.g. a recurring SIP), or create a new one. Every increment writes
      // a traceable InvestmentValueUpdate row rather than a silent bump.
      if (item.matchedEntity?.type === "INVESTMENT") {
        const existing = await prisma.investment.findFirst({ where: { id: item.matchedEntity.id, userId } });
        if (!existing) throw new ApiError(404, "That investment no longer exists.");
        const minorAmount = toMinor(item.amount);
        await prisma.investment.update({
          where: { id: existing.id },
          data: { amountInvested: { increment: minorAmount }, currentValue: { increment: minorAmount } },
        });
        await prisma.investmentValueUpdate.create({
          data: {
            investmentId: existing.id,
            userId,
            previousValue: existing.currentValue,
            newValue: existing.currentValue + minorAmount,
            note: `Contribution logged via AI Daily Capture: "${item.sourceText}"`,
          },
        });
        return { resultType: "investment", resultId: existing.id };
      }
      const input = investmentInputSchema.parse({
        name: item.title,
        type: item.investmentType ?? "OTHER",
        amountInvested: item.amount,
        currentValue: item.amount,
      });
      const investment = await prisma.investment.create({ data: { ...input, userId } });
      return { resultType: "investment", resultId: investment.id };
    }

    case "NOTE": {
      const input = noteInputSchema.parse({ content: item.content, title: item.title, category: "Journal" });
      const note = await prisma.note.create({ data: { ...input, userId } });
      return { resultType: "note", resultId: note.id };
    }

    // EVENT / FOOD_LOG / HEALTH_ACTIVITY / WATER_LOG / WAKE_EVENT /
    // SLEEP_EVENT / MEASUREMENT — no other module exists to hold this data
    // (EVENT deliberately stays LifeEvent-only too: a synthesized,
    // auto-completed Task would open an unintended XP-farming path through
    // free text). The already-CONFIRMED LifeEvent row IS the record.
    default:
      return { resultType: "lifeEvent", resultId: lifeEventId };
  }
}

/**
 * Confirms one or more pending capture items. Each is processed
 * independently — one failure never rolls back a sibling's success — with
 * the financial-safety gate (needsClarification) re-checked on freshly
 * re-parsed server data before anything is written, and an atomic
 * `updateMany({status:"PENDING_REVIEW"})` claim as the real idempotency
 * guard against a duplicate/concurrent confirm.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    const userId = session.user.id;
    if (!rateLimit(`ai-capture-confirm:${userId}`, 30, 60_000).success) {
      throw new ApiError(429, "Too many requests. Please slow down.");
    }

    const { itemIds } = captureConfirmSchema.parse(await req.json());
    const results: ConfirmResult[] = [];

    for (const itemId of itemIds) {
      const lifeEvent = await prisma.lifeEvent.findFirst({ where: { id: itemId, userId } });
      if (!lifeEvent) {
        results.push({ itemId, ok: false, error: "Not found." });
        continue;
      }
      if (lifeEvent.status !== "PENDING_REVIEW") {
        results.push({ itemId, ok: false, error: "Already processed." });
        continue;
      }

      const item = captureItemSchema.parse({ ...(lifeEvent.metadata as Record<string, unknown>), type: lifeEvent.type });

      if (item.needsClarification) {
        results.push({ itemId, ok: false, error: "Needs clarification first." });
        continue;
      }

      const claim = await prisma.lifeEvent.updateMany({
        where: { id: itemId, userId, status: "PENDING_REVIEW" },
        data: { status: "CONFIRMED" },
      });
      if (claim.count === 0) {
        results.push({ itemId, ok: false, error: "Already processed." });
        continue;
      }

      try {
        const { resultType, resultId } = await executeItem(userId, item, lifeEvent.id);
        await prisma.lifeEvent.update({
          where: { id: itemId },
          data: { metadata: { ...item, resultType, resultId } as unknown as Prisma.InputJsonValue },
        });
        if (RECURRING_CHECK_TYPES.has(item.type)) {
          await detectRecurringPattern(userId, { type: item.type, title: captureItemTitle(item) }).catch((err) =>
            console.error("recurring-pattern detection failed", err)
          );
        }
        results.push({ itemId, ok: true, resultType, resultId });
      } catch (err) {
        // Revert the claim — a failed write must not leave the item stuck
        // CONFIRMED with nothing behind it.
        await prisma.lifeEvent.update({ where: { id: itemId }, data: { status: "PENDING_REVIEW" } });
        results.push({ itemId, ok: false, error: err instanceof ApiError || err instanceof Error ? err.message : "Failed." });
      }
    }

    return NextResponse.json({ results });
  } catch (error) {
    return handleApiError(error);
  }
}
