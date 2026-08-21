import { prisma } from "@/lib/prisma";

export type NotificationType =
  | "HABIT_REMINDER"
  | "STREAK_REMINDER"
  | "CHALLENGE_REMINDER"
  | "COURSE_REMINDER"
  | "AI_MOTIVATION"
  | "COMMUNITY_INTERACTION"
  | "ACHIEVEMENT"
  | "WEEKLY_REVIEW"
  | "BUDGET_ALERT"
  | "SAVINGS_MILESTONE";

const PREFERENCE_FIELD: Record<NotificationType, string> = {
  HABIT_REMINDER: "habitReminders",
  STREAK_REMINDER: "streakReminders",
  CHALLENGE_REMINDER: "challengeReminders",
  COURSE_REMINDER: "courseReminders",
  AI_MOTIVATION: "aiMotivation",
  COMMUNITY_INTERACTION: "communityInteraction",
  ACHIEVEMENT: "achievementAlerts",
  WEEKLY_REVIEW: "weeklyReview",
  BUDGET_ALERT: "budgetAlerts",
  SAVINGS_MILESTONE: "savingsMilestones",
};

/** Shared with the AI check-in eligibility logic (src/lib/checkin.ts) — one definition of "quiet hours" for the whole app. */
export function isWithinQuietHours(start?: string | null, end?: string | null, now = new Date()): boolean {
  if (!start || !end) return false;
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  if ([sh, sm, eh, em].some(Number.isNaN)) return false;

  const minutesNow = now.getHours() * 60 + now.getMinutes();
  const startMin = sh * 60 + sm;
  const endMin = eh * 60 + em;
  if (startMin === endMin) return false;
  if (startMin < endMin) return minutesNow >= startMin && minutesNow < endMin;
  return minutesNow >= startMin || minutesNow < endMin; // window wraps midnight
}

/**
 * Notification delivery abstraction (spec §19). Phase 1 only writes an
 * in-app `Notification` row — the notification center reads directly from
 * that table. A real transport (email/push) is Phase 2: it would plug in
 * here, honoring `quietHoursStart/End` to *defer* delivery instead of
 * skipping it, the way the comment below marks.
 */
export const NotificationService = {
  async notify(
    userId: string,
    type: NotificationType,
    title: string,
    body: string,
    link?: string
  ) {
    const prefs = await prisma.notificationPreference.findUnique({ where: { userId } });

    if (prefs) {
      const field = PREFERENCE_FIELD[type] as keyof typeof prefs;
      if (prefs[field] === false) return null; // user opted out of this category
      if (isWithinQuietHours(prefs.quietHoursStart, prefs.quietHoursEnd)) {
        // In-app notification still recorded so it's waiting in the
        // notification center; a real push/email transport would queue
        // for post-quiet-hours delivery here instead of sending now.
      }
    }

    return prisma.notification.create({ data: { userId, type, title, body, link } });
  },
};
