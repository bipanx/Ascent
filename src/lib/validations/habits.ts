import { z } from "zod";

export const HABIT_CATEGORIES = [
  "Health",
  "Fitness",
  "Learning",
  "Productivity",
  "Finance",
  "Relationships",
  "Mindfulness",
  "Personal Growth",
  "Custom",
] as const;

export const FREQUENCY_TYPES = ["DAILY", "WEEKDAYS", "SPECIFIC_DAYS", "WEEKLY", "CUSTOM"] as const;
export const DIFFICULTIES = ["EASY", "MEDIUM", "HARD"] as const;
export const HABIT_STATUSES = ["ACTIVE", "PAUSED", "ARCHIVED"] as const;

export const habitInputSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60),
  description: z.string().max(500).optional().nullable(),
  icon: z.string().max(40).default("Sparkles"),
  category: z.enum(HABIT_CATEGORIES),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Must be a hex color")
    .default("#6366F1"),
  frequencyType: z.enum(FREQUENCY_TYPES),
  frequencyConfig: z.record(z.string(), z.unknown()).optional().nullable(),
  targetPerPeriod: z.number().int().min(1).max(30).default(1),
  reminderTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm")
    .optional()
    .nullable(),
  difficulty: z.enum(DIFFICULTIES).default("MEDIUM"),
  xpReward: z.number().int().min(0).max(200).default(0),
  coinReward: z.number().int().min(0).max(100).default(0),
  goalId: z.string().optional().nullable(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
});
export type HabitInput = z.infer<typeof habitInputSchema>;

export const habitUpdateSchema = habitInputSchema.partial().extend({
  status: z.enum(HABIT_STATUSES).optional(),
});
export type HabitUpdateInput = z.infer<typeof habitUpdateSchema>;

export const habitCompleteSchema = z.object({
  note: z.string().max(500).optional(),
  durationMinutes: z.number().int().min(0).max(600).optional(),
});
