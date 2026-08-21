import { z } from "zod";
import { TASK_CATEGORIES, TASK_PRIORITIES } from "./tasks";
import { HABIT_CATEGORIES, FREQUENCY_TYPES, DIFFICULTIES } from "./habits";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, SAVINGS_GOAL_CATEGORIES, INVESTMENT_TYPES } from "./finance";
import { MANIFESTATION_CATEGORIES } from "./manifestations";

/**
 * The full set of things a free-form message can be classified as (spec
 * §6, P4 §24). TASK/HABIT/GOAL/FINANCIAL_TRANSACTION/FINANCIAL_GOAL/
 * MANIFESTATION can all produce a proposedAction; NOTE/QUESTION/
 * GENERAL_CHAT never do.
 */
export const CLASSIFICATION_TYPES = [
  "TASK",
  "HABIT",
  "GOAL",
  "FINANCIAL_TRANSACTION",
  "FINANCIAL_GOAL",
  "MANIFESTATION",
  "NOTE",
  "QUESTION",
  "GENERAL_CHAT",
] as const;
export type ClassificationType = (typeof CLASSIFICATION_TYPES)[number];

// Field subsets deliberately mirror taskInputSchema/habitInputSchema/
// goalInputSchema (src/lib/validations/{tasks,habits,goals}.ts) — the AI
// only ever fills in a subset a user would naturally state in one sentence;
// everything else falls back to that schema's own defaults at execution
// time (src/app/api/ai/actions/[id]/confirm/route.ts).
export const proposedTaskSchema = z.object({
  actionType: z.literal("CREATE_TASK"),
  title: z.string().trim().min(2).max(120),
  description: z.string().max(500).optional(),
  dueDate: z.string().optional(), // ISO date string; coerced + re-validated at execution
  priority: z.enum(TASK_PRIORITIES).optional(),
  category: z.enum(TASK_CATEGORIES).optional(),
});

export const proposedHabitSchema = z.object({
  actionType: z.literal("CREATE_HABIT"),
  name: z.string().trim().min(2).max(60),
  description: z.string().max(500).optional(),
  frequencyType: z.enum(FREQUENCY_TYPES).optional(),
  category: z.enum(HABIT_CATEGORIES).optional(),
  reminderTime: z.string().optional(),
});

export const proposedGoalSchema = z.object({
  actionType: z.literal("CREATE_GOAL"),
  title: z.string().trim().min(2).max(80),
  description: z.string().max(500).optional(),
  category: z.enum(HABIT_CATEGORIES).optional(),
  targetDate: z.string().optional(),
});

// Amount stays a plain major-unit number here (like dueDate stays an ISO
// string above) — src/lib/validations/finance.ts's transactionInputSchema
// is the one that converts to minor units, at execution time
// (src/app/api/ai/actions/[id]/confirm/route.ts), never here.
export const proposedExpenseSchema = z.object({
  actionType: z.literal("CREATE_EXPENSE"),
  amount: z.number().positive(),
  category: z.enum(EXPENSE_CATEGORIES).optional(),
  description: z.string().max(500).optional(),
  date: z.string().optional(), // ISO date string; defaults to today at execution
});

export const proposedIncomeSchema = z.object({
  actionType: z.literal("CREATE_INCOME"),
  amount: z.number().positive(),
  category: z.enum(INCOME_CATEGORIES).optional(),
  description: z.string().max(500).optional(),
  date: z.string().optional(),
});

export const proposedSavingsGoalSchema = z.object({
  actionType: z.literal("CREATE_SAVINGS_GOAL"),
  name: z.string().trim().min(2).max(80),
  targetAmount: z.number().positive(),
  category: z.enum(SAVINGS_GOAL_CATEGORIES).optional(),
  targetDate: z.string().optional(),
});

// currentValue isn't asked for — a just-logged investment's current value
// equals what was paid for it; investmentUpdateSchema/the Investments page
// is where the user later marks its value up or down (money spec §18).
export const proposedInvestmentSchema = z.object({
  actionType: z.literal("CREATE_INVESTMENT"),
  name: z.string().trim().min(1).max(80),
  amountInvested: z.number().positive(),
  type: z.enum(INVESTMENT_TYPES).optional(),
});

// The AI only ever fills in the statement — frequency/dates stay at the
// manifestationInputSchema defaults (spec P4 §15/§24: keep AI-assisted
// creation just as lightweight as manual creation, and the user still
// confirms/edits before anything saves).
export const proposedManifestationSchema = z.object({
  actionType: z.literal("CREATE_MANIFESTATION"),
  content: z.string().trim().min(3).max(300),
  category: z.enum(MANIFESTATION_CATEGORIES).optional(),
});

// ----------------------------------------------------------------------
// Delete proposals — the Money↔Coach "also remove from there" half.
// These are never produced by a provider's classify() call: AIService.chat
// resolves the actual matching record from the database first (see
// src/lib/ai/finance-delete-intent.ts) and builds one of these directly,
// so `recordId`/`label` always describe a real row the user already owns
// by the time this reaches the user for review — never a guess the model
// made up. Still goes through the same propose → confirm flow as every
// other action (spec §13/§24: never auto-delete).
// ----------------------------------------------------------------------
const deleteFields = { recordId: z.string(), label: z.string() };
export const proposedDeleteExpenseSchema = z.object({ actionType: z.literal("DELETE_EXPENSE"), ...deleteFields });
export const proposedDeleteIncomeSchema = z.object({ actionType: z.literal("DELETE_INCOME"), ...deleteFields });
export const proposedDeleteSavingsGoalSchema = z.object({ actionType: z.literal("DELETE_SAVINGS_GOAL"), ...deleteFields });
export const proposedDeleteInvestmentSchema = z.object({ actionType: z.literal("DELETE_INVESTMENT"), ...deleteFields });

// "Smart Habit Optimization" (spec §27/§47) — like the delete proposals
// above, never produced directly by a provider's classify(): buildUserContext
// deliberately omits habit ids, so AIService.chat resolves the real,
// already-owned struggling habit first (src/lib/ai/habit-adjust-intent.ts)
// and builds this proposal itself. `changes` is deliberately restricted to
// the three "ease up" levers — never status/xpReward/coinReward/goalId —
// keeping the AI's write surface to exactly what a human editing the habit
// form could also do.
export const proposedAdjustHabitSchema = z.object({
  actionType: z.literal("ADJUST_HABIT"),
  recordId: z.string(),
  label: z.string(),
  changes: z
    .object({
      frequencyType: z.enum(FREQUENCY_TYPES).optional(),
      targetPerPeriod: z.number().int().min(1).max(30).optional(),
      difficulty: z.enum(DIFFICULTIES).optional(),
    })
    .refine((c) => Object.keys(c).length > 0, "At least one change is required."),
  reason: z.string().max(300),
});

export const proposedActionSchema = z.discriminatedUnion("actionType", [
  proposedTaskSchema,
  proposedHabitSchema,
  proposedGoalSchema,
  proposedExpenseSchema,
  proposedIncomeSchema,
  proposedSavingsGoalSchema,
  proposedInvestmentSchema,
  proposedManifestationSchema,
  proposedDeleteExpenseSchema,
  proposedDeleteIncomeSchema,
  proposedDeleteSavingsGoalSchema,
  proposedDeleteInvestmentSchema,
  proposedAdjustHabitSchema,
]);
export type ProposedAction = z.infer<typeof proposedActionSchema>;

/**
 * The full shape every AIProvider.classify() candidate is validated against
 * before AIService trusts it (spec §6: "Never trust raw AI output" — this
 * applies identically to the mock provider and a real model).
 */
export const classificationResultSchema = z.object({
  classification: z.enum(CLASSIFICATION_TYPES),
  reply: z.string().min(1).max(2000),
  proposedAction: proposedActionSchema.nullable().optional(),
});
export type ClassificationResult = z.infer<typeof classificationResultSchema>;

/** Body accepted by PATCH /api/ai/actions/[id] — the "CHANGE" flow (spec §13). */
export const actionUpdateSchema = z.object({
  payload: z.record(z.string(), z.unknown()),
});
