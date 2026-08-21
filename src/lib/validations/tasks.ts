import { z } from "zod";

/**
 * Task categories are deliberately distinct from HABIT_CATEGORIES
 * (src/lib/validations/habits.ts) — tasks are one-time actions (spec §4's
 * examples: "Submit assignment", "Call Mom", "Pay electricity bill") and
 * don't map cleanly onto habit-style life areas like "Mindfulness".
 */
export const TASK_CATEGORIES = [
  "Work",
  "Personal",
  "Health",
  "Finance",
  "Learning",
  "Home",
  "Errands",
  "Other",
] as const;

/** Spec §16 "Smart Priorities" — AI can recommend one, the user always confirms/changes it. */
export const TASK_PRIORITIES = ["MUST_DO", "SHOULD_DO", "COULD_DO"] as const;

export const TASK_STATUSES = ["TODO", "IN_PROGRESS", "DONE", "SKIPPED", "CANCELLED"] as const;

export const taskInputSchema = z.object({
  title: z.string().trim().min(2, "Title must be at least 2 characters").max(120),
  description: z.string().max(1000).optional().nullable(),
  dueDate: z.coerce.date().optional().nullable(),
  dueTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm")
    .optional()
    .nullable(),
  reminderAt: z.coerce.date().optional().nullable(),
  priority: z.enum(TASK_PRIORITIES).default("SHOULD_DO"),
  category: z.enum(TASK_CATEGORIES).default("Other"),
  notes: z.string().max(1000).optional().nullable(),
  goalId: z.string().optional().nullable(),
  habitId: z.string().optional().nullable(),
  courseId: z.string().optional().nullable(),
  challengeId: z.string().optional().nullable(),
});
export type TaskInput = z.infer<typeof taskInputSchema>;

export const taskUpdateSchema = taskInputSchema.partial().extend({
  status: z.enum(TASK_STATUSES).optional(),
});
export type TaskUpdateInput = z.infer<typeof taskUpdateSchema>;
