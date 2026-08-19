import { z } from "zod";
import { HABIT_CATEGORIES, FREQUENCY_TYPES, DIFFICULTIES } from "./habits";

export const onboardingSchema = z.object({
  mainGoal: z.string().trim().min(3).max(120),
  focusAreas: z.array(z.enum(HABIT_CATEGORIES)).min(1).max(5),
  timeCommitment: z.enum(["UNDER_15_MIN", "15_30_MIN", "30_60_MIN", "OVER_60_MIN"]),
  obstacles: z.string().max(300).optional(),
  habits: z
    .array(
      z.object({
        name: z.string().trim().min(2).max(60),
        category: z.enum(HABIT_CATEGORIES),
        icon: z.string().max(40).default("Sparkles"),
        frequencyType: z.enum(FREQUENCY_TYPES).default("DAILY"),
        difficulty: z.enum(DIFFICULTIES).default("EASY"),
      })
    )
    .min(1, "Add at least one habit to get started")
    .max(5),
});
export type OnboardingInput = z.infer<typeof onboardingSchema>;

export const TIME_COMMITMENT_LABELS: Record<string, string> = {
  UNDER_15_MIN: "Under 15 minutes a day",
  "15_30_MIN": "15–30 minutes a day",
  "30_60_MIN": "30–60 minutes a day",
  OVER_60_MIN: "Over an hour a day",
};
