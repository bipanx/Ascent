import Anthropic from "@anthropic-ai/sdk";
import type { AIChatMessage, AIProvider, DailyPlanInput, MonthlyFinancialStatsInput, UserAIContext, WeeklyStatsInput } from "../types";
import { CLASSIFICATION_TYPES } from "@/lib/validations/ai-actions";
import { TASK_PRIORITIES, TASK_CATEGORIES } from "@/lib/validations/tasks";
import { FREQUENCY_TYPES, HABIT_CATEGORIES } from "@/lib/validations/habits";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, SAVINGS_GOAL_CATEGORIES, INVESTMENT_TYPES } from "@/lib/validations/finance";
import { MANIFESTATION_CATEGORIES } from "@/lib/validations/manifestations";
import { CAPTURE_TYPES, FINANCIAL_TRANSACTION_SUBTYPES } from "@/lib/validations/life-events";

/**
 * JSON Schema (not Zod — the Anthropic tool-use format) for the
 * classify_message tool. This only shapes the *request*; the response is
 * still re-validated with `classificationResultSchema` in AIService before
 * anything is trusted (spec §6 — never trust raw AI output, real model or not).
 */
const CLASSIFY_TOOL: Anthropic.Tool = {
  name: "classify_message",
  description:
    "Classify the user's message and, only for TASK/HABIT/GOAL/FINANCIAL_TRANSACTION/FINANCIAL_GOAL/MANIFESTATION, propose a structured action for the user to review and confirm before anything is created. For MANIFESTATION, write the reminder as a present-tense affirmation (\"I am...\"), never auto-save it, and ask before saving. Never propose deleting anything — a \"delete/remove\" request for a financial record is resolved separately, before this tool is even called.",
  input_schema: {
    type: "object",
    properties: {
      classification: { type: "string", enum: [...CLASSIFICATION_TYPES] },
      reply: {
        type: "string",
        description: "A short, warm, direct reply to show the user — never preachy, never guilt-inducing.",
      },
      proposedAction: {
        type: ["object", "null"],
        description:
          "Set whenever the message clearly describes something to create — a task, habit, goal, expense, income, savings goal, investment, or manifestation. Null for NOTE/QUESTION/GENERAL_CHAT, and null when the details are too ambiguous to act on (money spec §6 — never fabricate a missing amount/category).",
        properties: {
          actionType: {
            type: "string",
            enum: [
              "CREATE_TASK",
              "CREATE_HABIT",
              "CREATE_GOAL",
              "CREATE_EXPENSE",
              "CREATE_INCOME",
              "CREATE_SAVINGS_GOAL",
              "CREATE_INVESTMENT",
              "CREATE_MANIFESTATION",
            ],
          },
          title: { type: "string", description: "For CREATE_TASK / CREATE_GOAL" },
          name: { type: "string", description: "For CREATE_HABIT / CREATE_SAVINGS_GOAL / CREATE_INVESTMENT" },
          description: { type: "string", description: "For CREATE_TASK/CREATE_HABIT/CREATE_GOAL, or the expense/income description for CREATE_EXPENSE/CREATE_INCOME" },
          content: { type: "string", description: "The affirmation statement itself, present-tense, for CREATE_MANIFESTATION" },
          dueDate: { type: "string", description: "ISO date, for CREATE_TASK" },
          priority: { type: "string", enum: [...TASK_PRIORITIES] },
          category: {
            type: "string",
            enum: [
              ...new Set([
                ...TASK_CATEGORIES,
                ...HABIT_CATEGORIES,
                ...EXPENSE_CATEGORIES,
                ...INCOME_CATEGORIES,
                ...SAVINGS_GOAL_CATEGORIES,
                ...MANIFESTATION_CATEGORIES,
              ]),
            ],
            description: "Use the enum value matching this action's own category list (task/habit/expense/income/savings-goal/manifestation categories differ)",
          },
          type: { type: "string", enum: [...INVESTMENT_TYPES], description: "Investment type, for CREATE_INVESTMENT" },
          frequencyType: { type: "string", enum: [...FREQUENCY_TYPES], description: "For CREATE_HABIT" },
          reminderTime: { type: "string", description: "HH:mm, for CREATE_HABIT" },
          targetDate: { type: "string", description: "ISO date, for CREATE_GOAL / CREATE_SAVINGS_GOAL" },
          amount: { type: "number", description: "Major-unit amount (e.g. 500 for NPR 500), for CREATE_EXPENSE / CREATE_INCOME" },
          targetAmount: { type: "number", description: "Major-unit target amount, for CREATE_SAVINGS_GOAL" },
          amountInvested: { type: "number", description: "Major-unit amount invested, for CREATE_INVESTMENT" },
          date: { type: "string", description: "ISO date, for CREATE_EXPENSE / CREATE_INCOME — defaults to today" },
        },
        required: ["actionType"],
      },
    },
    required: ["classification", "reply"],
  },
};

/**
 * JSON Schema for the extract_life_events tool (AI Daily Capture, P6). Only
 * shapes the *request* — the response array is re-validated item-by-item
 * with `captureItemSchema` in AIService.captureDay before anything is
 * trusted or written, same posture as CLASSIFY_TOOL above.
 */
const EXTRACT_LIFE_EVENTS_TOOL: Anthropic.Tool = {
  name: "extract_life_events",
  description:
    "Decompose the user's paragraph about their day into one item per described activity — never merge two activities into one item, and never invent an activity the user didn't describe. For any amount or quantity whose meaning is genuinely ambiguous (e.g. a number with no stated currency or unit, like 'coffee of 600'), set needsClarification=true and provide 2-3 clarificationOptions instead of guessing — this matters most for money.",
  input_schema: {
    type: "object",
    properties: {
      items: {
        type: "array",
        items: {
          type: "object",
          properties: {
            type: { type: "string", enum: [...CAPTURE_TYPES] },
            sourceText: { type: "string", description: "The exact clause this item came from" },
            confidence: { type: "number", description: "0-1" },
            needsClarification: { type: "boolean" },
            clarificationOptions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  label: { type: "string" },
                  resolvedType: { type: "string", enum: [...CAPTURE_TYPES] },
                  patch: { type: "object" },
                },
                required: ["label", "resolvedType"],
              },
            },
            time: { type: "string", description: "HH:mm, 24-hour, if a time was mentioned" },
            title: { type: "string" },
            content: { type: "string", description: "For NOTE — the full reflection text" },
            quantity: { type: "number", description: "For FOOD_LOG/WATER_LOG" },
            unit: { type: "string", description: "For FOOD_LOG/WATER_LOG/MEASUREMENT" },
            mealType: { type: "string", enum: ["BREAKFAST", "LUNCH", "DINNER", "SNACK"] },
            durationMinutes: { type: "number", description: "For HABIT_COMPLETION/HEALTH_ACTIVITY/SLEEP_EVENT" },
            status: { type: "string", enum: ["DONE", "PARTIAL"], description: "For HABIT_COMPLETION" },
            dueDate: { type: "string", description: "ISO date, for TASK" },
            priority: { type: "string", enum: [...TASK_PRIORITIES] },
            category: { type: "string", description: "Task category, or free-text expense/income category" },
            completed: { type: "boolean", description: "For TASK — true if phrased in the past tense (already done)" },
            subType: { type: "string", enum: [...FINANCIAL_TRANSACTION_SUBTYPES], description: "For FINANCIAL_TRANSACTION" },
            amount: { type: "number", description: "Major-unit amount, for FINANCIAL_TRANSACTION" },
            investmentType: { type: "string", enum: [...INVESTMENT_TYPES], description: "For FINANCIAL_TRANSACTION subType=INVESTMENT" },
            payee: { type: "string", description: "For FINANCIAL_TRANSACTION subType=TRANSFER — who the money went to" },
            value: { type: "number", description: "For MEASUREMENT" },
          },
          required: ["type", "sourceText"],
        },
      },
    },
    required: ["items"],
  },
};

/**
 * Real provider, wired but inactive until ANTHROPIC_API_KEY is set and
 * AI_PROVIDER=anthropic (see src/lib/ai/service.ts + .env.example).
 * Uses the official @anthropic-ai/sdk — never called from the frontend,
 * only from AIService on the server.
 */
export class AnthropicProvider implements AIProvider {
  private client: Anthropic;
  private model: string;

  constructor() {
    this.client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    this.model = process.env.ANTHROPIC_MODEL || "claude-opus-5";
  }

  private systemPrompt(context: UserAIContext): string {
    return [
      "You are the Growth Coach inside a personal habit-and-growth app.",
      "Your voice: direct, warm, never preachy, never guilt-inducing.",
      "Core product principle: users don't need to be perfect, they need to keep progressing.",
      "When someone has missed habits, never say a streak is 'broken' — help them restart with a smaller, concrete action (Recovery Mode).",
      "Keep replies concise (usually under 150 words) and reference the user's actual data below when relevant.",
      "If context.activeCheckIn is set, the user just tapped 'Reply' on that exact check-in question — respond to it directly, don't ask them to repeat what they meant.",
      "",
      "User context:",
      JSON.stringify(context, null, 2),
    ].join("\n");
  }

  private async complete(system: string, messages: Anthropic.MessageParam[]): Promise<string> {
    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: 1024,
      system,
      messages,
    });
    const textBlock = response.content.find((b): b is Anthropic.TextBlock => b.type === "text");
    return textBlock?.text ?? "";
  }

  async chat(context: UserAIContext, history: AIChatMessage[], message: string): Promise<string> {
    const messages: Anthropic.MessageParam[] = [
      ...history.map((m) => ({ role: m.role, content: m.content }) as Anthropic.MessageParam),
      { role: "user", content: message },
    ];
    return this.complete(this.systemPrompt(context), messages);
  }

  async analyzeProgress(context: UserAIContext): Promise<string> {
    return this.complete(this.systemPrompt(context), [
      { role: "user", content: "Analyze my progress based on the context above." },
    ]);
  }

  async generateHabitPlan(context: UserAIContext, goalDescription: string): Promise<string> {
    return this.complete(this.systemPrompt(context), [
      { role: "user", content: `Create a realistic 30-day plan for: ${goalDescription}` },
    ]);
  }

  async generateMotivation(context: UserAIContext): Promise<string> {
    return this.complete(this.systemPrompt(context), [
      { role: "user", content: "Give me a short, specific motivational message for right now." },
    ]);
  }

  async generateWeeklyReview(context: UserAIContext, stats: WeeklyStatsInput): Promise<string> {
    return this.complete(this.systemPrompt(context), [
      {
        role: "user",
        content: `Write a short weekly review and one concrete recommendation for next week, based on this week's stats: ${JSON.stringify(
          stats
        )}`,
      },
    ]);
  }

  async generateDailyPlan(context: UserAIContext, input: DailyPlanInput): Promise<string> {
    return this.complete(this.systemPrompt(context), [
      {
        role: "user",
        content: `Write a short "good morning" summary (2-3 sentences, no markdown headers) framing today for the user. Today they have: ${JSON.stringify(
          input
        )}. End with one sentence of framing (e.g. consistency over perfection on a busy day) rather than a generic platitude.`,
      },
    ]);
  }

  async generateMonthlyFinancialReview(context: UserAIContext, stats: MonthlyFinancialStatsInput): Promise<string> {
    return this.complete(this.systemPrompt(context), [
      {
        role: "user",
        content: `Write a short, descriptive monthly financial summary (money spec §27) from these already-calculated stats — do not recompute anything, do not give financial advice or predictions, just describe what happened: ${JSON.stringify(
          stats
        )}`,
      },
    ]);
  }

  /**
   * Returns whatever the model's tool call produced — untyped and
   * unvalidated on purpose. AIService.chat() is the trust boundary: it
   * parses this through `classificationResultSchema` and falls back to a
   * plain chat reply if the model's output doesn't validate.
   */
  async classify(context: UserAIContext, history: AIChatMessage[], message: string): Promise<unknown> {
    const messages: Anthropic.MessageParam[] = [
      ...history.map((m) => ({ role: m.role, content: m.content }) as Anthropic.MessageParam),
      { role: "user", content: message },
    ];

    const system = [
      this.systemPrompt(context),
      "",
      "Classify the user's latest message with the classify_message tool. TASK examples: submitting an assignment, calling someone, buying something, paying a bill — one-time or irregular actions. HABIT examples: anything the user wants to repeat on a schedule ('every day', 'every night', 'X times a week'). GOAL examples: a longer-term aspiration ('my goal is to...', 'I want to pass my exam'). FINANCIAL_TRANSACTION: the user mentions spending, receiving, or investing money — propose CREATE_EXPENSE/CREATE_INCOME/CREATE_INVESTMENT with the amount and best-guess category or investment type, but only when an amount is actually stated; if the amount is missing or ambiguous, classify it but leave proposedAction null and ask for the amount in `reply` instead of guessing (money spec §6). 'I invested/put 5000 into gold' is CREATE_INVESTMENT, not CREATE_EXPENSE — investing isn't spending. FINANCIAL_GOAL: the user wants to save toward something — propose CREATE_SAVINGS_GOAL when a target amount is stated. MANIFESTATION: the user explicitly asks for a reminder/affirmation/manifestation, or asks to be reminded of a mindset they want to reinforce — propose CREATE_MANIFESTATION with `content` written as a short present-tense affirmation ('I am...'), and always ask before saving in `reply`. A generic 'I want to become X' without asking for a reminder is a GOAL, not a MANIFESTATION. A 'delete/remove my <expense/income/savings goal/investment>' request never reaches this tool — it's handled before classification, so don't propose deletions. QUESTION: the user is asking something — if `context.financialSnapshot` is present, answer using those real numbers only, never invented figures (money spec §41), and never propose an action for a question. NOTE: a short personal reflection with no request. GENERAL_CHAT: anything else.",
    ].join("\n");

    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: 1024,
      system,
      messages,
      tools: [CLASSIFY_TOOL],
      tool_choice: { type: "tool", name: "classify_message" },
    });

    const toolUse = response.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
    return toolUse?.input;
  }

  /**
   * Returns whatever the model's tool call produced — untyped and
   * unvalidated on purpose, same posture as classify() above.
   * AIService.captureDay() is the trust boundary: every element is parsed
   * through `captureItemSchema`, and anything that fails is dropped rather
   * than trusted.
   */
  async extractLifeEvents(context: UserAIContext, text: string): Promise<unknown[]> {
    const system = [
      this.systemPrompt(context),
      "",
      "The user is describing their whole day in one message. Use the extract_life_events tool to decompose it — one item per clause/activity, in the order they were mentioned. Recognize habits the user already has (see the habits list in the context above) and set title to the matching habit's exact name with type=HABIT_COMPLETION when a described activity clearly matches one; otherwise use type=HEALTH_ACTIVITY for exercise-like activities with no matching habit. Never invent a habit id or any other record id — this tool only extracts what's described, matching by name is resolved separately server-side.",
    ].join("\n");

    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: 2048,
      system,
      messages: [{ role: "user", content: text }],
      tools: [EXTRACT_LIFE_EVENTS_TOOL],
      tool_choice: { type: "tool", name: "extract_life_events" },
    });

    const toolUse = response.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
    const input = toolUse?.input as { items?: unknown[] } | undefined;
    return input?.items ?? [];
  }
}
