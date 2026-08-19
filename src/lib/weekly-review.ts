import { prisma } from "@/lib/prisma";
import { AIService } from "@/lib/ai/service";

interface WeeklyStatsWithIds {
  overallCompletion: number;
  bestHabit: { id: string; name: string; rate: number } | null;
  weakestHabit: { id: string; name: string; rate: number } | null;
  bestStreak: number;
  xpEarned: number;
}

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Monday of the calendar week containing `date` — stable so re-generating mid-week updates the same row. */
export function getWeekStart(date: Date): Date {
  const d = startOfDay(date);
  const dayIndex = d.getDay(); // 0 = Sunday
  const diffToMonday = (dayIndex + 6) % 7;
  d.setDate(d.getDate() - diffToMonday);
  return d;
}

async function computeWeeklyStats(userId: string, weekStart: Date, now: Date): Promise<WeeklyStatsWithIds> {
  const daysElapsed = Math.max(1, Math.round((startOfDay(now).getTime() - weekStart.getTime()) / 86_400_000) + 1);

  const habits = await prisma.habit.findMany({
    where: { userId, status: "ACTIVE" },
    include: { completions: { where: { date: { gte: weekStart } } } },
  });

  const rates = habits.map((h) => ({
    id: h.id,
    name: h.name,
    rate: Math.min(100, Math.round((h.completions.length / daysElapsed) * 100)),
  }));

  const overallCompletion = rates.length
    ? Math.round(rates.reduce((sum, r) => sum + r.rate, 0) / rates.length)
    : 0;

  const sorted = [...rates].sort((a, b) => b.rate - a.rate);
  const bestHabit = sorted[0] ?? null;
  const weakestHabit = sorted.length > 1 ? sorted[sorted.length - 1] : null;

  const [streak, xpAgg] = await Promise.all([
    prisma.userStreak.findUnique({ where: { userId } }),
    prisma.xPTransaction.aggregate({
      where: { userId, createdAt: { gte: weekStart } },
      _sum: { amount: true },
    }),
  ]);

  return {
    overallCompletion,
    bestHabit,
    weakestHabit,
    bestStreak: streak?.bestStreak ?? 0,
    xpEarned: xpAgg._sum.amount ?? 0,
  };
}

/** Fetches this week's review if one exists, otherwise generates + persists it (spec §21). */
export async function getOrCreateWeeklyReview(userId: string) {
  const now = new Date();
  const weekStart = getWeekStart(now);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);

  const existing = await prisma.weeklyReview.findUnique({
    where: { userId_weekStart: { userId, weekStart } },
  });
  if (existing) return existing;

  const stats = await computeWeeklyStats(userId, weekStart, now);
  const aiRecommendation = await AIService.generateWeeklyReview(userId, stats);

  return prisma.weeklyReview.create({
    data: {
      userId,
      weekStart,
      weekEnd,
      overallCompletion: stats.overallCompletion,
      bestHabitId: stats.bestHabit?.id ?? null,
      bestHabitRate: stats.bestHabit?.rate ?? null,
      weakestHabitId: stats.weakestHabit?.id ?? null,
      weakestHabitRate: stats.weakestHabit?.rate ?? null,
      bestStreak: stats.bestStreak,
      xpEarned: stats.xpEarned,
      aiRecommendation,
    },
  });
}

export { computeWeeklyStats };
