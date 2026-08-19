import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError } from "@/lib/api";
import { getXPProgress } from "@/lib/gamification";
import { isHabitDueToday } from "@/lib/habits/due-today";
import { getRecoveryStatus, missedDaysSince } from "@/lib/recovery";

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export async function GET() {
  try {
    const session = await requireSession();
    const userId = session.user.id;
    const today = startOfDay(new Date());

    const [profile, streak, habits] = await Promise.all([
      prisma.profile.findUniqueOrThrow({ where: { userId } }),
      prisma.userStreak.findUnique({ where: { userId } }),
      prisma.habit.findMany({
        where: { userId, status: "ACTIVE" },
        include: { completions: { where: { date: today } } },
        orderBy: { createdAt: "asc" },
      }),
    ]);

    const dueToday = habits.filter((h) => isHabitDueToday(h, today));
    const completedToday = dueToday.filter((h) => h.completions.length > 0);

    const [xpToday, coinsToday] = await Promise.all([
      prisma.xPTransaction.aggregate({ where: { userId, createdAt: { gte: today } }, _sum: { amount: true } }),
      prisma.coinTransaction.aggregate({ where: { userId, createdAt: { gte: today } }, _sum: { amount: true } }),
    ]);

    // Worst-case Recovery Mode tier across active habits drives the dashboard banner.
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

    return NextResponse.json({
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
      })),
      recovery,
      hasHabits: habits.length > 0,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
