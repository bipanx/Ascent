import { z } from "zod";
import { HABIT_CATEGORIES } from "./habits";

export const GOAL_STATUSES = ["ACTIVE", "COMPLETED", "ARCHIVED"] as const;

export const goalInputSchema = z.object({
  title: z.string().trim().min(2).max(80),
  description: z.string().max(500).optional().nullable(),
  category: z.enum(HABIT_CATEGORIES),
  targetDate: z.coerce.date().optional().nullable(),
});
export type GoalInput = z.infer<typeof goalInputSchema>;

export const goalUpdateSchema = goalInputSchema.partial().extend({
  status: z.enum(GOAL_STATUSES).optional(),
});
