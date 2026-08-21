import { z } from "zod";

export const notificationPreferenceSchema = z.object({
  habitReminders: z.boolean().optional(),
  streakReminders: z.boolean().optional(),
  challengeReminders: z.boolean().optional(),
  courseReminders: z.boolean().optional(),
  aiMotivation: z.boolean().optional(),
  communityInteraction: z.boolean().optional(),
  achievementAlerts: z.boolean().optional(),
  weeklyReview: z.boolean().optional(),
  budgetAlerts: z.boolean().optional(),
  savingsMilestones: z.boolean().optional(),
  quietHoursStart: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .optional()
    .nullable(),
  quietHoursEnd: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .optional()
    .nullable(),
});

export const userSettingsSchema = z.object({
  theme: z.enum(["light", "dark", "system"]).optional(),
  locale: z.string().max(10).optional(),
  timezone: z.string().max(60).optional(),
  weekStartsOn: z.number().int().min(0).max(6).optional(),
});

export const profileUpdateSchema = z.object({
  displayName: z.string().trim().min(1).max(60).optional(),
  bio: z.string().max(300).optional().nullable(),
  avatarUrl: z.string().url().max(500).optional().nullable(),
  isPublic: z.boolean().optional(),
  publicHabits: z.boolean().optional(),
  publicAchievements: z.boolean().optional(),
  aiDataUsageConsent: z.boolean().optional(),
});
