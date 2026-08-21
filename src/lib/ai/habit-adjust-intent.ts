import { prisma } from "@/lib/prisma";
import type { Difficulty } from "@/lib/gamification";

export interface AdjustMatch {
  habitId: string;
  label: string;
  completionRate: number;
  changes: { frequencyType?: string; targetPerPeriod?: number; difficulty?: string };
  reason: string;
}

export interface AdjustHealthy {
  habitName: string;
  completionRate: number;
}

const GENERAL_OPTIMIZE_PATTERN = /\b(help me improve my habits?|optimize my habits?|improve my habits?|improve my consistency)\b/i;
const NAMED_ADJUST_PATTERN = /\b(change|adjust|lower|reduce|ease up on|make .*(easier|simpler))\b/i;
const HABIT_HINT_PATTERN = /\bhabit\b|\bfrequency\b|\bdifficult(y|ies)\b|\btarget\b/i;
// A message can contain more than one hint word ("...frequency of my ...
// habit?"), and String.replace only touches the first match without `g`.
// Kept as a separate constant from HABIT_HINT_PATTERN above rather than
// adding `g` to that one directly — a global-flag RegExp is stateful across
// `.test()` calls (`lastIndex` persists), which would silently break the
// intent check below if the two uses shared one object.
const HABIT_HINT_PATTERN_G = /\bhabit\b|\bfrequency\b|\bdifficult(y|ies)\b|\btarget\b/gi;

const STRUGGLING_THRESHOLD = 50; // % completion over the tracked window
const MIN_TRACKED_DAYS = 7; // don't judge a habit that's barely started yet

const DIFFICULTY_STEP_DOWN: Record<Difficulty, Difficulty | null> = {
  HARD: "MEDIUM",
  MEDIUM: "EASY",
  EASY: null,
};

const FREQUENCY_STEP_DOWN: Record<string, string | null> = {
  DAILY: "WEEKDAYS",
  WEEKDAYS: "WEEKLY",
};

/**
 * Detects an intent to adjust/optimize a struggling habit (spec §27/§47).
 * Two shapes: "help me improve my habits" (no habit named — the weakest
 * ACTIVE habit is considered) or "change/lower/reduce my <habit>" (a named
 * habit). Deliberately narrow so ordinary conversation ("I want to change
 * careers") doesn't misfire — requires a habit-shaped word alongside the verb.
 */
export function parseAdjustIntent(message: string): { mode: "general" } | { mode: "named"; term: string } | null {
  if (GENERAL_OPTIMIZE_PATTERN.test(message)) return { mode: "general" };
  if (!NAMED_ADJUST_PATTERN.test(message) || !HABIT_HINT_PATTERN.test(message)) return null;

  const term = message
    .replace(NAMED_ADJUST_PATTERN, " ")
    .replace(HABIT_HINT_PATTERN_G, " ")
    .replace(/\b(my|the|this|that|a|an|of|please|can you|could you|should i|to)\b/gi, " ")
    .replace(/[.!?]+$/, "")
    .replace(/\s+/g, " ")
    .trim();

  return { mode: "named", term };
}

/** One suggested step down in effort — difficulty first, then target count, then frequency. Null if there's nothing left to ease. */
function suggestChanges(habit: { difficulty: string; targetPerPeriod: number; frequencyType: string }): AdjustMatch["changes"] | null {
  const easierDifficulty = DIFFICULTY_STEP_DOWN[habit.difficulty as Difficulty];
  if (easierDifficulty) return { difficulty: easierDifficulty };

  if (habit.targetPerPeriod > 1) {
    return { targetPerPeriod: Math.max(1, Math.floor(habit.targetPerPeriod / 2)) };
  }

  const easierFrequency = FREQUENCY_STEP_DOWN[habit.frequencyType];
  if (easierFrequency) return { frequencyType: easierFrequency };

  return null;
}

async function activeHabitsWithCompletionRate(userId: string) {
  const today = new Date(new Date().setHours(0, 0, 0, 0));
  const rangeStart = new Date(today);
  rangeStart.setDate(rangeStart.getDate() - 29);

  const habits = await prisma.habit.findMany({ where: { userId, status: "ACTIVE" } });
  const completions = await prisma.habitCompletion.groupBy({
    by: ["habitId"],
    where: { userId, date: { gte: rangeStart } },
    _count: { _all: true },
  });
  const countByHabit = new Map(completions.map((c) => [c.habitId, c._count._all]));

  return habits.map((h) => {
    const habitStart = new Date(new Date(h.startDate).setHours(0, 0, 0, 0));
    const daysTracked = Math.max(1, Math.min(30, Math.round((today.getTime() - habitStart.getTime()) / 86_400_000) + 1));
    const completionRate = Math.min(100, Math.round(((countByHabit.get(h.id) ?? 0) / daysTracked) * 100));
    return { habit: h, completionRate, daysTracked };
  });
}

/**
 * Resolves an adjust intent against the user's REAL, already-owned active
 * habits — like finance-delete-intent.ts, the model never supplies a
 * habitId directly (buildUserContext deliberately omits it), so this is the
 * only place a recordId for an ADJUST_HABIT proposal can come from.
 *
 * Returns a match to propose, `{ healthy }` if a named habit was found but
 * isn't actually struggling (so the AI should say so, not propose a change),
 * or null if nothing applicable was found.
 */
export async function findAdjustMatch(
  userId: string,
  intent: { mode: "general" } | { mode: "named"; term: string }
): Promise<AdjustMatch | { healthy: AdjustHealthy } | null> {
  const candidates = await activeHabitsWithCompletionRate(userId);
  const trackedEnough = candidates.filter((c) => c.daysTracked >= MIN_TRACKED_DAYS);

  let target: (typeof candidates)[number] | undefined;

  if (intent.mode === "general") {
    target = [...trackedEnough].sort((a, b) => a.completionRate - b.completionRate)[0];
    if (!target || target.completionRate >= STRUGGLING_THRESHOLD) return null;
  } else {
    const needle = intent.term.toLowerCase();
    if (!needle) return null;
    const found = candidates.find((c) => c.habit.name.toLowerCase().includes(needle));
    if (!found) return null;
    if (found.completionRate >= STRUGGLING_THRESHOLD || found.daysTracked < MIN_TRACKED_DAYS) {
      return { healthy: { habitName: found.habit.name, completionRate: found.completionRate } };
    }
    target = found;
  }

  const changes = suggestChanges(target.habit);
  if (!changes) return null; // already at the easiest settings — nothing left to suggest

  const changeDescription = changes.difficulty
    ? `lowering the difficulty to ${changes.difficulty.toLowerCase()}`
    : changes.targetPerPeriod
      ? `reducing the target to ${changes.targetPerPeriod}x per period`
      : `easing the frequency to ${changes.frequencyType?.toLowerCase()}`;

  return {
    habitId: target.habit.id,
    label: target.habit.name,
    completionRate: target.completionRate,
    changes,
    reason: `"${target.habit.name}" has a ${target.completionRate}% completion rate over the last ${target.daysTracked} days — ${changeDescription} might make it easier to keep up.`,
  };
}
