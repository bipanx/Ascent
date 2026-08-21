import { NextRequest, NextResponse } from "next/server";
import { prisma, jsonOrNull } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { proposedActionSchema } from "@/lib/validations/ai-actions";
import { taskInputSchema } from "@/lib/validations/tasks";
import { habitInputSchema } from "@/lib/validations/habits";
import { goalInputSchema } from "@/lib/validations/goals";
import { transactionInputSchema, savingsGoalInputSchema, investmentInputSchema } from "@/lib/validations/finance";
import { manifestationInputSchema } from "@/lib/validations/manifestations";
import { checkBudgetThresholds } from "@/lib/finance/budget";

type Params = { params: Promise<{ id: string }> };

/**
 * Executes a previously-proposed AI action (spec §13's "Backend validates
 * with Zod → Backend executes" step). The stored payload is re-validated
 * here — never assumed trustworthy just because it's already in the
 * database — and then run through the *exact same* input schema a manual
 * create would use, so an AI-created task/habit/goal can never bypass a
 * rule a human-created one is subject to.
 */
export async function POST(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const userId = session.user.id;
    if (!rateLimit(`ai-action-confirm:${userId}`, 30, 60_000).success) {
      throw new ApiError(429, "Too many requests. Please slow down.");
    }

    const { id } = await params;
    const action = await prisma.aIAction.findFirst({ where: { id, userId } });
    if (!action) throw new ApiError(404, "Proposed action not found.");
    if (action.status !== "PROPOSED") throw new ApiError(409, "This action was already confirmed or cancelled.");

    const proposed = proposedActionSchema.parse(action.payload);

    let resultId: string;
    let resultType:
      | "task"
      | "habit"
      | "goal"
      | "expense"
      | "income"
      | "savingsGoal"
      | "investment"
      | "manifestation"
      | "deletedExpense"
      | "deletedIncome"
      | "deletedSavingsGoal"
      | "deletedInvestment"
      | "adjustedHabit";

    switch (proposed.actionType) {
      case "CREATE_TASK": {
        const input = taskInputSchema.parse({
          title: proposed.title,
          description: proposed.description,
          dueDate: proposed.dueDate ? new Date(proposed.dueDate) : undefined,
          priority: proposed.priority,
          category: proposed.category,
        });
        const task = await prisma.task.create({ data: { ...input, userId } });
        resultId = task.id;
        resultType = "task";
        break;
      }
      case "CREATE_HABIT": {
        const input = habitInputSchema.parse({
          name: proposed.name,
          description: proposed.description,
          category: proposed.category ?? "Personal Growth",
          frequencyType: proposed.frequencyType ?? "DAILY",
          reminderTime: proposed.reminderTime,
        });
        const habit = await prisma.habit.create({
          data: { ...input, userId, frequencyConfig: jsonOrNull(input.frequencyConfig) },
        });
        resultId = habit.id;
        resultType = "habit";
        break;
      }
      case "CREATE_GOAL": {
        const input = goalInputSchema.parse({
          title: proposed.title,
          description: proposed.description,
          category: proposed.category ?? "Personal Growth",
          targetDate: proposed.targetDate ? new Date(proposed.targetDate) : undefined,
        });
        const goal = await prisma.goal.create({ data: { ...input, userId } });
        resultId = goal.id;
        resultType = "goal";
        break;
      }
      case "CREATE_EXPENSE":
      case "CREATE_INCOME": {
        const input = transactionInputSchema.parse({
          type: proposed.actionType === "CREATE_EXPENSE" ? "EXPENSE" : "INCOME",
          amount: proposed.amount,
          category: proposed.category ?? "Other",
          description: proposed.description,
          date: proposed.date ? new Date(proposed.date) : new Date(),
        });
        const transaction = await prisma.financialTransaction.create({ data: { ...input, userId } });
        if (transaction.type === "EXPENSE") {
          await checkBudgetThresholds(userId, transaction.category).catch((err) => console.error("budget threshold check failed", err));
        }
        resultId = transaction.id;
        resultType = proposed.actionType === "CREATE_EXPENSE" ? "expense" : "income";
        break;
      }
      case "CREATE_SAVINGS_GOAL": {
        const input = savingsGoalInputSchema.parse({
          name: proposed.name,
          targetAmount: proposed.targetAmount,
          category: proposed.category ?? "CUSTOM",
          targetDate: proposed.targetDate ? new Date(proposed.targetDate) : undefined,
        });
        const goal = await prisma.savingsGoal.create({ data: { ...input, userId } });
        resultId = goal.id;
        resultType = "savingsGoal";
        break;
      }
      case "CREATE_MANIFESTATION": {
        const input = manifestationInputSchema.parse({
          content: proposed.content,
          category: proposed.category ?? "Personal",
        });
        const manifestation = await prisma.manifestation.create({ data: { ...input, userId } });
        resultId = manifestation.id;
        resultType = "manifestation";
        break;
      }
      case "CREATE_INVESTMENT": {
        // currentValue defaults to what was paid — this is a just-logged
        // purchase, not a mark-to-market update (money spec §18).
        const input = investmentInputSchema.parse({
          name: proposed.name,
          type: proposed.type ?? "OTHER",
          amountInvested: proposed.amountInvested,
          currentValue: proposed.amountInvested,
        });
        const investment = await prisma.investment.create({ data: { ...input, userId } });
        resultId = investment.id;
        resultType = "investment";
        break;
      }
      // Delete proposals (Money↔Coach "also remove from there") — the
      // recordId was already resolved against this user's own data when
      // proposed (src/lib/ai/finance-delete-intent.ts), but ownership is
      // re-checked here too rather than trusting the stored payload alone.
      case "DELETE_EXPENSE":
      case "DELETE_INCOME": {
        const existing = await prisma.financialTransaction.findFirst({ where: { id: proposed.recordId, userId } });
        if (!existing) throw new ApiError(404, "That record no longer exists.");
        await prisma.financialTransaction.delete({ where: { id: existing.id } });
        resultId = existing.id;
        resultType = proposed.actionType === "DELETE_EXPENSE" ? "deletedExpense" : "deletedIncome";
        break;
      }
      case "DELETE_SAVINGS_GOAL": {
        const existing = await prisma.savingsGoal.findFirst({ where: { id: proposed.recordId, userId } });
        if (!existing) throw new ApiError(404, "That record no longer exists.");
        await prisma.savingsGoal.delete({ where: { id: existing.id } });
        resultId = existing.id;
        resultType = "deletedSavingsGoal";
        break;
      }
      case "DELETE_INVESTMENT": {
        const existing = await prisma.investment.findFirst({ where: { id: proposed.recordId, userId } });
        if (!existing) throw new ApiError(404, "That record no longer exists.");
        await prisma.investment.delete({ where: { id: existing.id } });
        resultId = existing.id;
        resultType = "deletedInvestment";
        break;
      }
      // "Smart Habit Optimization" (spec §27/§47) — recordId was already
      // resolved against this user's own ACTIVE habits when proposed
      // (src/lib/ai/habit-adjust-intent.ts), but ownership is re-checked
      // here too, and `changes` is applied via prisma.habit.update the same
      // way a manual edit through the habit form would be — never a
      // separate, less-validated write path.
      case "ADJUST_HABIT": {
        const existing = await prisma.habit.findFirst({ where: { id: proposed.recordId, userId } });
        if (!existing) throw new ApiError(404, "That habit no longer exists.");
        const updated = await prisma.habit.update({ where: { id: existing.id }, data: proposed.changes });
        resultId = updated.id;
        resultType = "adjustedHabit";
        break;
      }
    }

    await prisma.aIAction.update({ where: { id }, data: { status: "CONFIRMED", resultId } });

    return NextResponse.json({ ok: true, resultType, resultId });
  } catch (error) {
    return handleApiError(error);
  }
}
