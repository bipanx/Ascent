import { prisma } from "@/lib/prisma";
import { getXPProgress } from "@/lib/gamification";
import { isHabitDueToday } from "@/lib/habits/due-today";
import { getRecoveryStatus, missedDaysSince } from "@/lib/recovery";
import { getPriorityTasks } from "@/lib/tasks/priority-tasks";
import { pickDashboardManifestation } from "@/lib/manifestations/eligibility";
import { getTodayTimeline } from "@/lib/timeline";

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/**
 * Assembles the unified "Today" page (spec §27): habits, priority tasks,
 * streak/XP, Recovery Mode, and a glance at any active challenge/course.
 * Pulled out of the route handler so it's callable (and testable against
 * the real database) without a NextAuth session in the loop — mirrors
 * buildUserContext()/completeHabit()/completeTask() living in lib/.
 */
export async function getDashboardData(userId: string) {
  const today = startOfDay(new Date());

  const [profile, streak, habits, relevantTasks, tasksWithDueDate, tasksCompletedToday, challengeParticipation, courseProgress, timeline, pendingHabitSuggestion] =
    await Promise.all([
      prisma.profile.findUniqueOrThrow({ where: { userId } }),
      prisma.userStreak.findUnique({ where: { userId } }),
      prisma.habit.findMany({
        where: { userId, status: "ACTIVE" },
        include: { completions: { where: { date: today } } },
        orderBy: { createdAt: "asc" },
      }),
      getPriorityTasks(userId, today),
      prisma.task.findMany({ where: { userId, status: { in: ["TODO", "IN_PROGRESS"] }, dueDate: { not: null } } }),
      prisma.task.count({ where: { userId, status: "DONE", completedAt: { gte: today } } }),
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
      getTodayTimeline(userId, today),
      // AI Daily Capture's recurring-pattern nudge (spec: "turn this into a
      // habit?") — a PROPOSED CREATE_HABIT AIAction with no conversation,
      // surfaced directly here and rendered via the existing
      // ActionProposalCard, never a new confirm/cancel mechanism.
      prisma.aIAction.findFirst({
        where: { userId, status: "PROPOSED", conversationId: null, actionType: "CREATE_HABIT" },
        orderBy: { createdAt: "desc" },
      }),
    ]);

  const tasksDueTodayOpen = tasksWithDueDate.filter((t) => t.dueDate && isSameDay(t.dueDate, today)).length;

  const dueToday = habits.filter((h) => isHabitDueToday(h, today));
  const completedToday = dueToday.filter((h) => h.completions.length > 0);

  const [xpToday, coinsToday] = await Promise.all([
    prisma.xPTransaction.aggregate({ where: { userId, createdAt: { gte: today } }, _sum: { amount: true } }),
    prisma.coinTransaction.aggregate({ where: { userId, createdAt: { gte: today } }, _sum: { amount: true } }),
  ]);

  // Worst-case Recovery Mode tier across active habits drives the Today banner.
  let worstMissed = 0;
  let worstHabitName: string | undefined;
  for (const h of habits) {
    const missed = missedDaysSince(h.lastCompletedAt, today);
    if (missed > worstMissed) {
      worstMissed = missed;
      worstHabitName = h.name;
    }
  }
  const recovery = worstMissed > 0 ? getRecoveryStatus(worstMissed, worstHabitName) : null;

  const manifestation = await pickDashboardManifestation(userId, new Date());

  return {
    profile: {
      displayName: profile.displayName,
      level: profile.level,
      xp: profile.xp,
      coins: profile.coins,
      xpProgress: getXPProgress(profile.xp),
    },
    streak: { current: streak?.currentStreak ?? 0, best: streak?.bestStreak ?? 0 },
    todayStats: {
      completed: completedToday.length,
      total: dueToday.length,
      percent: dueToday.length ? Math.round((completedToday.length / dueToday.length) * 100) : 0,
      xpEarnedToday: xpToday._sum.amount ?? 0,
      coinsEarnedToday: coinsToday._sum.amount ?? 0,
    },
    todayHabits: dueToday.map((h) => ({
      id: h.id,
      name: h.name,
      icon: h.icon,
      category: h.category,
      color: h.color,
      frequencyType: h.frequencyType,
      currentStreak: h.currentStreak,
      xpReward: h.xpReward,
      coinReward: h.coinReward,
      reminderTime: h.reminderTime,
      difficulty: h.difficulty,
      completedToday: h.completions.length > 0,
      todayCompletionStatus: (h.completions[0]?.status as "DONE" | "PARTIAL" | undefined) ?? null,
    })),
    recovery,
    hasHabits: habits.length > 0,
    tasksStats: {
      completed: tasksCompletedToday,
      total: tasksCompletedToday + tasksDueTodayOpen,
    },
    priorityTasks: relevantTasks.slice(0, 5).map((t) => ({
      id: t.id,
      title: t.title,
      priority: t.priority,
      category: t.category,
      dueDate: t.dueDate,
      status: t.status,
    })),
    moreTasksCount: Math.max(0, relevantTasks.length - 5),
    activeChallenge: challengeParticipation
      ? {
          id: challengeParticipation.challenge.id,
          title: challengeParticipation.challenge.title,
          progress: challengeParticipation.progress,
          daysCompleted: challengeParticipation.daysCompleted,
          durationDays: challengeParticipation.challenge.durationDays,
        }
      : null,
    activeCourse: courseProgress
      ? { id: courseProgress.course.id, title: courseProgress.course.title, progressPercent: courseProgress.progressPercent }
      : null,
    manifestation: manifestation ? { id: manifestation.id, content: manifestation.content, category: manifestation.category } : null,
    timeline,
    pendingHabitSuggestion: pendingHabitSuggestion
      ? { id: pendingHabitSuggestion.id, actionType: pendingHabitSuggestion.actionType, payload: pendingHabitSuggestion.payload, status: pendingHabitSuggestion.status }
      : null,
  };
}
