import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError } from "@/lib/api";

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export async function GET() {
  try {
    const session = await requireSession();
    const userId = session.user.id;

    const today = startOfDay(new Date());
    const rangeStart = new Date(today);
    rangeStart.setDate(rangeStart.getDate() - 29); // 30-day window incl. today

    const [habits, completions, xpTx] = await Promise.all([
      prisma.habit.findMany({ where: { userId }, select: { id: true, name: true, status: true, startDate: true } }),
      prisma.habitCompletion.findMany({
        where: { userId, date: { gte: rangeStart } },
        select: { habitId: true, date: true },
      }),
      prisma.xPTransaction.findMany({
        where: { userId, createdAt: { gte: rangeStart } },
        select: { amount: true, createdAt: true },
      }),
    ]);

    const activeHabits = habits.filter((h) => h.status !== "ARCHIVED");

    // --- Build a 30-day daily series: completions count + XP earned that day.
    const dayBuckets: { date: string; completions: number; xp: number }[] = [];
    for (let i = 0; i < 30; i++) {
      const d = new Date(rangeStart);
      d.setDate(d.getDate() + i);
      dayBuckets.push({ date: d.toISOString().slice(0, 10), completions: 0, xp: 0 });
    }
    const bucketIndex = new Map(dayBuckets.map((b, i) => [b.date, i]));

    for (const c of completions) {
      const key = c.date.toISOString().slice(0, 10);
      const idx = bucketIndex.get(key);
      if (idx !== undefined) dayBuckets[idx].completions += 1;
    }
    for (const tx of xpTx) {
      const key = startOfDay(tx.createdAt).toISOString().slice(0, 10);
      const idx = bucketIndex.get(key);
      if (idx !== undefined) dayBuckets[idx].xp += tx.amount;
    }

    const dailyCompletionRate = dayBuckets.map((b) => ({
      date: b.date,
      completions: b.completions,
      percent: activeHabits.length ? Math.min(100, Math.round((b.completions / activeHabits.length) * 100)) : 0,
    }));

    // --- Per-habit trend over the window.
    const perHabitCounts = new Map<string, number>();
    for (const c of completions) {
      perHabitCounts.set(c.habitId, (perHabitCounts.get(c.habitId) ?? 0) + 1);
    }
    const habitTrends = activeHabits.map((h) => {
      const daysTracked = Math.max(
        1,
        Math.min(30, Math.round((today.getTime() - startOfDay(h.startDate).getTime()) / 86_400_000) + 1)
      );
      const count = perHabitCounts.get(h.id) ?? 0;
      return { habitId: h.id, name: h.name, completionRate: Math.min(100, Math.round((count / daysTracked) * 100)) };
    });
    const sortedTrends = [...habitTrends].sort((a, b) => b.completionRate - a.completionRate);
    const bestHabit = sortedTrends[0] ?? null;
    const weakestHabit = sortedTrends.length > 1 ? sortedTrends[sortedTrends.length - 1] : null;

    // --- Most consistent day of week (highest average completion).
    const dayOfWeekTotals = new Array(7).fill(0);
    const dayOfWeekCounts = new Array(7).fill(0);
    for (const b of dayBuckets) {
      const dow = new Date(b.date + "T00:00:00").getDay();
      dayOfWeekTotals[dow] += b.completions;
      dayOfWeekCounts[dow] += 1;
    }
    let mostConsistentDay = "Monday";
    let bestAvg = -1;
    for (let dow = 0; dow < 7; dow++) {
      const avg = dayOfWeekCounts[dow] ? dayOfWeekTotals[dow] / dayOfWeekCounts[dow] : 0;
      if (avg > bestAvg) {
        bestAvg = avg;
        mostConsistentDay = DAY_NAMES[dow];
      }
    }

    // --- Most commonly missed habit = most zero-completion days among due days (approximated over the window).
    const missCounts = activeHabits.map((h) => ({
      name: h.name,
      misses: 30 - (perHabitCounts.get(h.id) ?? 0),
    }));
    const mostMissed = missCounts.sort((a, b) => b.misses - a.misses)[0] ?? null;

    const streak = await prisma.userStreak.findUnique({ where: { userId } });

    // --- Consistency Score (spec §33) — a transparent blend of three
    // things, not an opaque number: how often habits get done (50%), how
    // long the current streak has run (30%, capped at a 30-day streak so
    // it can't dominate forever), and how *even* completion has been day to
    // day rather than swinging between all-or-nothing (20%, via std. dev.
    // of the daily completion rate — lower spread = higher score).
    const completionComponent = habitTrends.length
      ? habitTrends.reduce((sum, h) => sum + h.completionRate, 0) / habitTrends.length
      : 0;
    const streakComponent = Math.min(100, ((streak?.currentStreak ?? 0) / 30) * 100);
    const percents = dailyCompletionRate.map((d) => d.percent);
    const meanPercent = percents.reduce((sum, p) => sum + p, 0) / percents.length;
    const variance = percents.reduce((sum, p) => sum + (p - meanPercent) ** 2, 0) / percents.length;
    const consistencyComponent = Math.max(0, 100 - Math.sqrt(variance));
    const consistencyScore = Math.round(0.5 * completionComponent + 0.3 * streakComponent + 0.2 * consistencyComponent);

    return NextResponse.json({
      dailyCompletionRate,
      xpHistory: dayBuckets.map((b) => ({ date: b.date, xp: b.xp })),
      habitTrends: sortedTrends,
      bestHabit,
      weakestHabit,
      mostConsistentDay,
      mostCommonMissedHabit: mostMissed?.name ?? null,
      streak: { current: streak?.currentStreak ?? 0, best: streak?.bestStreak ?? 0 },
      consistencyScore,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
