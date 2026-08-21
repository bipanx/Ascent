import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { buildUserContext } from "./context";
import { MockAIProvider } from "./providers/mock";
import type { AIChatMessage, AIProvider, DailyPlanInput, MonthlyFinancialStatsInput, WeeklyStatsInput } from "./types";
import { classificationResultSchema, type ClassificationType, type ProposedAction } from "@/lib/validations/ai-actions";
import { captureItemSchema, type CaptureItem } from "@/lib/validations/life-events";
import type { ChatAttachment } from "@/lib/validations/ai";
import { isFinancialQuestion, buildFinancialSnapshot } from "./finance-intent";
import { parseDeleteIntent, findDeleteMatch, recordTypeLabel } from "./finance-delete-intent";
import { parseAdjustIntent, findAdjustMatch } from "./habit-adjust-intent";
import { matchHabit, resolveInvestmentTarget } from "./capture-entity-match";

let cachedProvider: AIProvider | null = null;

/** Honest acknowledgment for an attachment neither provider can actually process (see the note in AIService.chat). */
function attachmentAck(attachment: ChatAttachment): string {
  const cant = attachment.type.startsWith("audio/")
    ? "listen to voice messages"
    : attachment.type.startsWith("image/")
      ? "see images"
      : "read file contents";
  return `I've saved "${attachment.name}" — I can't ${cant} in chat yet, so tell me what's important in it and I'll help from there.`;
}

const DELETE_ACTION_TYPE = {
  EXPENSE: "DELETE_EXPENSE",
  INCOME: "DELETE_INCOME",
  SAVINGS_GOAL: "DELETE_SAVINGS_GOAL",
  INVESTMENT: "DELETE_INVESTMENT",
} as const;

/**
 * Attaches a real, owned matchedEntity to a capture item — the provider
 * only ever guessed a name (buildUserContext's habits[] carries no ids), so
 * this is the one place that guess is actually verified against the user's
 * own data. A HABIT_COMPLETION guess that can't be verified is downgraded
 * to HEALTH_ACTIVITY rather than ever being trusted as-is (mirrors the same
 * "never trust a model-supplied id" rule as finance-delete-intent.ts /
 * habit-adjust-intent.ts).
 */
async function resolveCaptureEntities(userId: string, item: CaptureItem): Promise<CaptureItem> {
  if (item.type === "HABIT_COMPLETION") {
    const match = await matchHabit(userId, item.title);
    if (match) return { ...item, matchedEntity: { type: "HABIT", id: match.id, label: match.label } };
    return {
      type: "HEALTH_ACTIVITY",
      sourceText: item.sourceText,
      confidence: Math.min(item.confidence, 0.6),
      needsClarification: item.needsClarification,
      clarificationOptions: item.clarificationOptions,
      time: item.time,
      title: item.title,
      durationMinutes: item.durationMinutes,
    };
  }
  if (item.type === "FINANCIAL_TRANSACTION" && item.subType === "INVESTMENT") {
    const match = await resolveInvestmentTarget(userId, item.title);
    if (match) return { ...item, matchedEntity: { type: "INVESTMENT", id: match.id, label: match.label } };
  }
  return item;
}

/**
 * Selects the active provider from AI_PROVIDER ("mock" | "anthropic").
 * The Anthropic SDK is only imported when actually selected, so the
 * mock-only path (the default) never needs @anthropic-ai/sdk or a key.
 */
async function getProvider(): Promise<AIProvider> {
  if (cachedProvider) return cachedProvider;
  const kind = (process.env.AI_PROVIDER || "mock").toLowerCase();
  if (kind === "anthropic") {
    const { AnthropicProvider } = await import("./providers/anthropic");
    cachedProvider = new AnthropicProvider();
  } else {
    cachedProvider = new MockAIProvider();
  }
  return cachedProvider;
}

export interface ChatResult {
  conversationId: string;
  reply: string;
  classification: ClassificationType;
  proposedAction: { id: string; actionType: string; payload: ProposedAction } | null;
}

/**
 * The only surface the rest of the app talks to for AI features (spec
 * §17). Route handlers under /api/ai/* call these — never a provider or
 * an AI SDK directly.
 */
export const AIService = {
  async chat(
    userId: string,
    conversationId: string | null,
    message: string,
    checkInId?: string | null,
    attachment?: ChatAttachment | null
  ): Promise<ChatResult> {
    const context = await buildUserContext(userId);

    // Replying to a check-in (spec §11) — the coach should already know
    // what's being discussed, so the user never has to repeat the question.
    if (checkInId) {
      const checkIn = await prisma.dailyCheckIn.findFirst({ where: { id: checkInId, userId } });
      if (checkIn) context.activeCheckIn = { question: checkIn.question };
    }

    // Same conditional-injection pattern as activeCheckIn above (money spec
    // §33) — only fetched, and only ever sent to the provider, when this
    // specific message asks something financial.
    if (isFinancialQuestion(message)) {
      context.financialSnapshot = await buildFinancialSnapshot(userId);
    }

    let conversation = conversationId
      ? await prisma.aIConversation.findFirst({
          where: { id: conversationId, userId },
          include: { messages: { orderBy: { createdAt: "asc" } } },
        })
      : null;

    if (!conversation) {
      conversation = await prisma.aIConversation.create({
        data: { userId, title: message.slice(0, 60) || "New conversation" },
        include: { messages: true },
      });
    }

    const history: AIChatMessage[] = conversation.messages.map((m) => ({
      role: m.role === "ASSISTANT" ? "assistant" : "user",
      content: m.content,
    }));

    // Neither provider actually reads file contents (mock is templated by
    // design; the Anthropic call here is text-only, not a multimodal
    // request) — an attachment-only message skips classification entirely
    // rather than feeding an empty string through it, and either way the
    // reply gets an honest note instead of pretending to have seen inside
    // the file (spec §24's "never fabricate" applies here too).
    let result: { classification: ClassificationType; reply: string; proposedAction?: ProposedAction | null };

    // Money↔Coach "also remove from there" — resolved against the real
    // database here (not inside a provider) so it's identical for mock and
    // Anthropic, and so what gets proposed is always an actual, already-
    // owned record rather than something the model guessed at (spec §24).
    const deleteIntent = message ? parseDeleteIntent(message) : null;
    if (deleteIntent) {
      const match = await findDeleteMatch(userId, deleteIntent.recordType, deleteIntent.term);
      const classification: ClassificationType =
        deleteIntent.recordType === "SAVINGS_GOAL" || deleteIntent.recordType === "INVESTMENT" ? "FINANCIAL_GOAL" : "FINANCIAL_TRANSACTION";

      if (!match) {
        result = {
          classification,
          reply: deleteIntent.term
            ? `I couldn't find ${recordTypeLabel(deleteIntent.recordType)} matching "${deleteIntent.term}" to delete — could you double-check the name?`
            : `Which ${recordTypeLabel(deleteIntent.recordType)} do you want to delete? Tell me its name or category.`,
          proposedAction: null,
        };
      } else {
        result = {
          classification,
          reply: `Found "${match.label}". Delete it?`,
          proposedAction: { actionType: DELETE_ACTION_TYPE[match.recordType], recordId: match.id, label: match.label } as ProposedAction,
        };
      }
    } else if (message && parseAdjustIntent(message)) {
      // "Smart Habit Optimization" (spec §27/§47) — resolved against the
      // real database here, same reasoning as the delete-intent shortcut
      // above: never let the model propose a change to a habit it merely
      // guessed the id of, and never propose adjusting a habit that's
      // actually doing fine.
      const intent = parseAdjustIntent(message)!;
      const match = await findAdjustMatch(userId, intent);

      if (!match) {
        result = {
          classification: "HABIT",
          reply:
            intent.mode === "general"
              ? "Your habits are looking solid right now — nothing stands out as struggling enough to need a change. Keep it up!"
              : "I couldn't find a habit matching that, or there's nothing left to ease on it — could you double-check the name?",
          proposedAction: null,
        };
      } else if ("healthy" in match) {
        result = {
          classification: "HABIT",
          reply: `"${match.healthy.habitName}" is actually doing well — ${match.healthy.completionRate}% completion. No need to change it!`,
          proposedAction: null,
        };
      } else {
        result = {
          classification: "HABIT",
          reply: `${match.reason} Want me to make that change?`,
          proposedAction: {
            actionType: "ADJUST_HABIT",
            recordId: match.habitId,
            label: match.label,
            changes: match.changes,
            reason: match.reason,
          } as ProposedAction,
        };
      }
    } else if (!message && attachment) {
      result = { classification: "GENERAL_CHAT", reply: attachmentAck(attachment), proposedAction: null };
    } else {
      const provider = await getProvider();
      const rawCandidate = await provider.classify(context, history, message);

      // The trust boundary (spec §6/§13): whatever the provider returned —
      // templated object from the mock, or a real model's tool call — is
      // validated here before anything downstream sees it. A candidate that
      // fails validation degrades to a plain conversational reply instead of
      // crashing the chat or silently executing something unvalidated.
      const parsed = classificationResultSchema.safeParse(rawCandidate);
      result = parsed.success
        ? parsed.data
        : {
            classification: "GENERAL_CHAT" as const,
            reply: await provider.chat(context, history, message),
            proposedAction: null,
          };

      if (attachment) result = { ...result, reply: `${result.reply}\n\n${attachmentAck(attachment)}` };
    }

    await prisma.$transaction([
      prisma.aIMessage.create({
        data: {
          conversationId: conversation.id,
          role: "USER",
          content: message,
          attachmentUrl: attachment?.dataUrl,
          attachmentName: attachment?.name,
          attachmentType: attachment?.type,
          attachmentSize: attachment?.size,
        },
      }),
      prisma.aIMessage.create({
        data: { conversationId: conversation.id, role: "ASSISTANT", content: result.reply },
      }),
      prisma.aIConversation.update({ where: { id: conversation.id }, data: {} }), // bumps updatedAt
    ]);

    let proposedAction: ChatResult["proposedAction"] = null;
    if (result.proposedAction) {
      const action = await prisma.aIAction.create({
        data: {
          userId,
          conversationId: conversation.id,
          actionType: result.proposedAction.actionType,
          payload: result.proposedAction as unknown as Prisma.InputJsonValue,
          status: "PROPOSED",
        },
      });
      proposedAction = { id: action.id, actionType: action.actionType, payload: result.proposedAction };
    }

    return {
      conversationId: conversation.id,
      reply: result.reply,
      classification: result.classification,
      proposedAction,
    };
  },

  /**
   * AI Daily Capture (P6): decomposes one free-form paragraph into several
   * structured items and persists each as a PENDING_REVIEW LifeEvent — a
   * genuine departure from the one-message-one-proposedAction shape the
   * rest of this file uses (classificationResultSchema only ever allows a
   * single proposedAction), so this is a parallel, purpose-built pipeline
   * rather than a shoehorned extension of chat()/classify(). Still holds
   * the same trust-boundary discipline throughout: every raw item is
   * re-validated with captureItemSchema before it's ever persisted, and
   * entity matches are resolved against the user's real, owned data here —
   * never trusted from the provider (see capture-entity-match.ts).
   */
  async captureDay(userId: string, text: string): Promise<{ batchId: string; items: (CaptureItem & { id: string; status: string })[] }> {
    const context = await buildUserContext(userId);
    const raw = await (await getProvider()).extractLifeEvents(context, text);

    const valid: CaptureItem[] = [];
    for (const candidate of raw) {
      const parsed = captureItemSchema.safeParse(candidate);
      if (parsed.success) valid.push(parsed.data);
      else console.warn("AI Daily Capture: dropped an item that failed validation", parsed.error.issues);
    }

    if (valid.length === 0) return { batchId: randomUUID(), items: [] };

    const resolved = await Promise.all(valid.map((item) => resolveCaptureEntities(userId, item)));

    const batchId = randomUUID();
    const created = await prisma.$transaction(
      resolved.map((item) =>
        prisma.lifeEvent.create({
          data: { userId, batchId, sourceText: item.sourceText, type: item.type, metadata: item as unknown as Prisma.InputJsonValue },
        })
      )
    );

    return {
      batchId,
      items: created.map((le) => ({ ...(le.metadata as unknown as CaptureItem), id: le.id, status: le.status })) as (CaptureItem & {
        id: string;
        status: string;
      })[],
    };
  },

  async analyzeProgress(userId: string): Promise<string> {
    const context = await buildUserContext(userId);
    return (await getProvider()).analyzeProgress(context);
  },

  async generateHabitPlan(userId: string, goalDescription: string): Promise<string> {
    const context = await buildUserContext(userId);
    return (await getProvider()).generateHabitPlan(context, goalDescription);
  },

  async generateMotivation(userId: string): Promise<string> {
    const context = await buildUserContext(userId);
    return (await getProvider()).generateMotivation(context);
  },

  async generateWeeklyReview(userId: string, stats: WeeklyStatsInput): Promise<string> {
    const context = await buildUserContext(userId);
    return (await getProvider()).generateWeeklyReview(context, stats);
  },

  async generateDailyPlan(userId: string, input: DailyPlanInput): Promise<string> {
    const context = await buildUserContext(userId);
    return (await getProvider()).generateDailyPlan(context, input);
  },

  async generateMonthlyFinancialReview(userId: string, stats: MonthlyFinancialStatsInput): Promise<string> {
    const context = await buildUserContext(userId);
    return (await getProvider()).generateMonthlyFinancialReview(context, stats);
  },
};
