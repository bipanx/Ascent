import { prisma } from "@/lib/prisma";
import { getRecoveryStatus, missedDaysSince } from "@/lib/recovery";
import type { UserAIContext } from "./types";

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * Builds the real, per-user context the AI Coach reasons over (spec §16):
 * goals, habits with streaks/completion rates, overall streak, weekly/
 * monthly completion, recent misses, active challenge/course, and the
 * current Recovery Mode tier. Every provider (mock or real) receives the
 * exact same shape.
 */
export async function buildUserContext(userId: string): Promise<UserAIContext> {
  const [profile, streak, goals, habits, challengeParticipation, courseProgress] =
    await Promise.all([
      prisma.profile.findUnique({ where: { userId } }),
      prisma.userStreak.findUnique({ where: { userId } }),
      prisma.goal.findMany({ where: { userId, status: "ACTIVE" }, take: 10 }),
      prisma.habit.findMany({
        where: { userId, status: "ACTIVE" },
        include: {
          completions: {
            where: { date: { gte: new Date(Date.now() - 30 * 86_400_000) } },
          },
        },
      }),
      prisma.challengeParticipant.findFirst({
        where: { userId, status: "ACTIVE" },
        include: { challenge: true },
        orderBy: { joinedAt: "desc" },
      }),
      prisma.courseProgress.findFirst({
        where: { userId, status: "IN_PROGRESS" },
        include: { course: true },
        orderBy: { startedAt: "desc" },
      }),
    ]);

  const now = new Date();
  const habitSummaries = habits.map((h) => {
    const daysTracked = Math.max(
      1,
      Math.min(30, Math.round((now.getTime() - h.startDate.getTime()) / 86_400_000) + 1)
    );
    const completionRate30d = Math.min(100, Math.round((h.completions.length / daysTracked) * 100));
    return {
      name: h.name,
      category: h.category,
      frequencyType: h.frequencyType,
      currentStreak: h.currentStreak,
      bestStreak: h.bestStreak,
      completionRate30d,
      status: h.status,
      missedDays: missedDaysSince(h.lastCompletedAt, now),
    };
  });

  const recentMisses = habitSummaries.filter((h) => h.missedDays >= 2).map((h) => h.name);

  const weeklyCompletionRate = habitSummaries.length
    ? Math.round(
        habitSummaries.reduce((sum, h) => sum + Math.min(100, h.completionRate30d), 0) /
          habitSummaries.length
      )
    : 0;

  const overallMissed = missedDaysSince(streak?.lastActiveDate ?? null, now);
  const recovery = streak ? getRecoveryStatus(overallMissed) : null;

  return {
    displayName: profile?.displayName ?? "there",
    level: profile?.level ?? 1,
    xp: profile?.xp ?? 0,
    coins: profile?.coins ?? 0,
    overallStreak: { current: streak?.currentStreak ?? 0, best: streak?.bestStreak ?? 0 },
    weeklyCompletionRate,
    monthlyCompletionRate: weeklyCompletionRate, // 30-day window is already used above
    goals: goals.map((g) => ({ title: g.title, category: g.category, status: g.status })),
    habits: habitSummaries.map(({ missedDays: _missedDays, ...rest }) => rest),
    recentMisses,
    activeChallenge: challengeParticipation
      ? { title: challengeParticipation.challenge.title, progress: challengeParticipation.progress }
      : null,
    activeCourse: courseProgress
      ? { title: courseProgress.course.title, progressPercent: courseProgress.progressPercent }
      : null,
    recovery: recovery ? { tier: recovery.tier, missedDays: recovery.missedDays } : null,
    activeCheckIn: null,
    financialSnapshot: null,
  };
}

export { startOfDay };
