import { prisma } from "@/lib/prisma";
import { AIService } from "@/lib/ai/service";
import { getPriorityTasks } from "@/lib/tasks/priority-tasks";
import { isHabitDueToday } from "@/lib/habits/due-today";

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export interface DailyPlanResult {
  summary: string;
  highlightedTaskIds: string[];
  highlightedHabitIds: string[];
  generatedAt: string;
}

/**
 * The Today page's "Good morning" AI summary (spec §15) — generated once
 * per calendar day and cached in `DailyPlan`, not regenerated on every
 * page load (an LLM call per pageview would be both slow and wasteful).
 */
export async function getOrCreateDailyPlan(userId: string): Promise<DailyPlanResult> {
  const today = startOfDay(new Date());

  const existing = await prisma.dailyPlan.findUnique({ where: { userId_date: { userId, date: today } } });
  if (existing) {
    return {
      summary: existing.summary,
      highlightedTaskIds: existing.highlightedTaskIds as string[],
      highlightedHabitIds: existing.highlightedHabitIds as string[],
      generatedAt: existing.createdAt.toISOString(),
    };
  }

  const [priorityTasks, dueTodayHabits] = await Promise.all([
    getPriorityTasks(userId, today),
    prisma.habit.findMany({ where: { userId, status: "ACTIVE" } }).then((habits) => habits.filter((h) => isHabitDueToday(h, today))),
  ]);

  const summary = await AIService.generateDailyPlan(userId, {
    priorityTasks: priorityTasks.map((t) => ({ title: t.title, priority: t.priority })),
    habitsDueToday: dueTodayHabits.length,
  });

  try {
    const created = await prisma.dailyPlan.create({
      data: {
        userId,
        date: today,
        summary,
        highlightedTaskIds: priorityTasks.map((t) => t.id),
        highlightedHabitIds: dueTodayHabits.map((h) => h.id),
      },
    });
    return {
      summary: created.summary,
      highlightedTaskIds: created.highlightedTaskIds as string[],
      highlightedHabitIds: created.highlightedHabitIds as string[],
      generatedAt: created.createdAt.toISOString(),
    };
  } catch {
    // Race with another request generating the same day's plan
    // concurrently — the unique constraint wins, so just read what's there.
    const raced = await prisma.dailyPlan.findUniqueOrThrow({ where: { userId_date: { userId, date: today } } });
    return {
      summary: raced.summary,
      highlightedTaskIds: raced.highlightedTaskIds as string[],
      highlightedHabitIds: raced.highlightedHabitIds as string[],
      generatedAt: raced.createdAt.toISOString(),
    };
  }
}
