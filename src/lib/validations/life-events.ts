import { z } from "zod";
import { TASK_CATEGORIES, TASK_PRIORITIES } from "./tasks";
import { INVESTMENT_TYPES } from "./finance";

/**
 * AI Daily Capture (P6). One free-form paragraph decomposes into several
 * typed items — never saved as a single note. Every item goes through this
 * schema before it's ever persisted (raw provider output) and again before
 * it's ever executed (stored LifeEvent.metadata) — the same "never trust
 * AI output, always re-validate at the boundary" discipline already used
 * for classificationResultSchema/proposedActionSchema in ai-actions.ts.
 */

export const CAPTURE_TYPES = [
  "HABIT_COMPLETION",
  "TASK",
  "EVENT",
  "FOOD_LOG",
  "HEALTH_ACTIVITY",
  "WATER_LOG",
  "FINANCIAL_TRANSACTION",
  "NOTE",
  "WAKE_EVENT",
  "SLEEP_EVENT",
  "MEASUREMENT",
] as const;
export type CaptureType = (typeof CAPTURE_TYPES)[number];

const clarificationOptionSchema = z.object({
  label: z.string().max(60), // e.g. "NPR 600 expense" / "600 ml" / "Something else"
  resolvedType: z.enum(CAPTURE_TYPES),
  patch: z.record(z.string(), z.unknown()).optional(),
});

const baseFields = {
  sourceText: z.string().trim().min(1).max(300),
  confidence: z.number().min(0).max(1).default(0.7),
  needsClarification: z.boolean().default(false),
  clarificationOptions: z.array(clarificationOptionSchema).max(4).optional(),
  time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm")
    .optional()
    .nullable(),
};

// Never provider-supplied directly — AIService.captureDay attaches this
// after resolving a REAL, already-owned row (same rule as
// finance-delete-intent.ts / habit-adjust-intent.ts: a model can only ever
// refer to something by name, never by id).
const matchedEntitySchema = z
  .object({
    type: z.enum(["HABIT", "INVESTMENT"]),
    id: z.string(),
    label: z.string(),
  })
  .nullable()
  .optional();

export const habitCompletionItemSchema = z.object({
  type: z.literal("HABIT_COMPLETION"),
  ...baseFields,
  title: z.string().trim().min(1).max(120),
  status: z.enum(["DONE", "PARTIAL"]).default("DONE"),
  durationMinutes: z.number().int().min(0).max(600).optional(),
  matchedEntity: matchedEntitySchema,
});

export const taskItemSchema = z.object({
  type: z.literal("TASK"),
  ...baseFields,
  title: z.string().trim().min(1).max(120),
  dueDate: z.string().optional().nullable(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  category: z.enum(TASK_CATEGORIES).optional(),
  // Past-tense phrasing ("submitted the report") means it's already done —
  // the task is created and immediately completed, never a silent skip.
  completed: z.boolean().default(false),
});

export const eventItemSchema = z.object({
  type: z.literal("EVENT"),
  ...baseFields,
  title: z.string().trim().min(1).max(120),
});

export const foodLogItemSchema = z.object({
  type: z.literal("FOOD_LOG"),
  ...baseFields,
  title: z.string().trim().min(1).max(120),
  quantity: z.number().positive().optional(),
  unit: z.string().max(20).optional(),
  mealType: z.enum(["BREAKFAST", "LUNCH", "DINNER", "SNACK"]).optional(),
});

export const healthActivityItemSchema = z.object({
  type: z.literal("HEALTH_ACTIVITY"),
  ...baseFields,
  title: z.string().trim().min(1).max(120),
  durationMinutes: z.number().int().min(0).max(600).optional(),
});

export const waterLogItemSchema = z.object({
  type: z.literal("WATER_LOG"),
  ...baseFields,
  title: z.string().max(60).default("Water"),
  quantity: z.number().positive(),
  unit: z.enum(["ml", "L", "glasses", "cups"]).default("L"),
});

export const FINANCIAL_TRANSACTION_SUBTYPES = ["EXPENSE", "INCOME", "INVESTMENT", "TRANSFER"] as const;

export const financialTransactionItemSchema = z.object({
  type: z.literal("FINANCIAL_TRANSACTION"),
  ...baseFields,
  subType: z.enum(FINANCIAL_TRANSACTION_SUBTYPES),
  title: z.string().trim().min(1).max(120),
  // Absent + needsClarification when even the number's meaning is unclear
  // ("coffee of 600") — never guessed at write time (spec's financial
  // safety rule).
  amount: z.number().positive().optional(),
  category: z.string().max(40).optional(),
  investmentType: z.enum(INVESTMENT_TYPES).optional(),
  payee: z.string().max(80).optional(), // TRANSFER only
  matchedEntity: matchedEntitySchema, // INVESTMENT sub-type only
});

export const noteItemSchema = z.object({
  type: z.literal("NOTE"),
  ...baseFields,
  content: z.string().trim().min(1).max(2000),
  title: z.string().max(120).optional(),
});

export const wakeEventItemSchema = z.object({
  type: z.literal("WAKE_EVENT"),
  ...baseFields,
  title: z.string().max(60).default("Woke up"),
});

export const sleepEventItemSchema = z.object({
  type: z.literal("SLEEP_EVENT"),
  ...baseFields,
  title: z.string().max(60).default("Slept"),
  durationMinutes: z.number().int().min(0).max(1440).optional(),
});

export const measurementItemSchema = z.object({
  type: z.literal("MEASUREMENT"),
  ...baseFields,
  title: z.string().max(60),
  value: z.number(),
  unit: z.string().max(20).optional(),
});

export const captureItemSchema = z.discriminatedUnion("type", [
  habitCompletionItemSchema,
  taskItemSchema,
  eventItemSchema,
  foodLogItemSchema,
  healthActivityItemSchema,
  waterLogItemSchema,
  financialTransactionItemSchema,
  noteItemSchema,
  wakeEventItemSchema,
  sleepEventItemSchema,
  measurementItemSchema,
]);
export type CaptureItem = z.infer<typeof captureItemSchema>;

export const captureRequestSchema = z.object({
  text: z.string().trim().min(3, "Tell me a bit more about your day.").max(2000),
});

export const captureConfirmSchema = z.object({
  itemIds: z.array(z.string()).min(1).max(50),
});

// Body accepted by PATCH /api/ai/capture/[id] — both plain field edits and
// the "resolve an ambiguity" flow (which also switches `type`) go through
// this same shape. `patch` is merged into the stored metadata, then the
// MERGED result is re-validated by captureItemSchema before saving — never
// trust a client-supplied patch on its own.
export const captureEditSchema = z.object({
  patch: z.record(z.string(), z.unknown()),
  type: z.enum(CAPTURE_TYPES).optional(),
});
