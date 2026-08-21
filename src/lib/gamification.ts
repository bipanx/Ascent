/**
 * Core gamification engine: XP curve, level progression, coin rules, and
 * badge-criteria evaluation.
 *
 * These are pure functions on purpose — the same curve backs the seeded
 * `Level` reference table (prisma/seed.ts) and every runtime XP-granting
 * action (habit completion, streak milestones, challenge/lesson
 * completion) so the two never drift apart. Nothing here talks to the
 * database; callers pass in whatever stats they already fetched and wrap
 * the resulting writes in a Prisma transaction.
 */

export interface LevelCurveEntry {
  level: number;
  xpRequired: number;
  title: string;
}

const LEVEL_TITLES: Record<number, string> = {
  1: "Newcomer",
  2: "Starter",
  3: "Builder",
  4: "Achiever",
  5: "Momentum Keeper",
  6: "Disciplined",
  7: "Focused",
  8: "Committed",
  9: "Steady",
  10: "Consistent",
  15: "Habit Architect",
  20: "Growth Specialist",
  30: "Mastery Track",
  40: "Elite",
  50: "Legend",
};

function titleForLevel(level: number): string {
  if (LEVEL_TITLES[level]) return LEVEL_TITLES[level];
  const known = Object.keys(LEVEL_TITLES)
    .map(Number)
    .filter((l) => l <= level)
    .sort((a, b) => b - a);
  return known.length ? LEVEL_TITLES[known[0]] : "Level " + level;
}

/**
 * Levels 1→0, 2→100, 3→250, 4→500 come straight from the product spec.
 * From level 5 on, the per-level XP increment keeps growing by 50 so the
 * curve stays smooth and always-increasing without needing a lookup table
 * that someone has to hand-tune forever.
 */
export function generateLevelCurve(maxLevel = 60): LevelCurveEntry[] {
  const entries: LevelCurveEntry[] = [{ level: 1, xpRequired: 0, title: titleForLevel(1) }];
  let xp = 0;
  let increment = 0;
  for (let level = 2; level <= maxLevel; level++) {
    if (level === 2) increment = 100;
    else if (level === 3) increment = 150;
    else if (level === 4) increment = 250;
    else increment += 50;
    xp += increment;
    entries.push({ level, xpRequired: xp, title: titleForLevel(level) });
  }
  return entries;
}

export const LEVEL_CURVE = generateLevelCurve();
export const MAX_LEVEL = LEVEL_CURVE[LEVEL_CURVE.length - 1].level;

export function getLevelForXP(xp: number): LevelCurveEntry {
  let current = LEVEL_CURVE[0];
  for (const entry of LEVEL_CURVE) {
    if (xp >= entry.xpRequired) current = entry;
    else break;
  }
  return current;
}

export function getNextLevel(xp: number): LevelCurveEntry | null {
  const current = getLevelForXP(xp);
  return LEVEL_CURVE.find((e) => e.level === current.level + 1) ?? null;
}

export interface XPProgress {
  current: LevelCurveEntry;
  next: LevelCurveEntry | null;
  xpIntoLevel: number;
  xpForLevel: number;
  xpToNextLevel: number;
  percent: number;
}

export function getXPProgress(xp: number): XPProgress {
  const current = getLevelForXP(xp);
  const next = getNextLevel(xp);
  if (!next) {
    return { current, next: null, xpIntoLevel: 0, xpForLevel: 0, xpToNextLevel: 0, percent: 100 };
  }
  const xpIntoLevel = xp - current.xpRequired;
  const xpForLevel = next.xpRequired - current.xpRequired;
  return {
    current,
    next,
    xpIntoLevel,
    xpForLevel,
    xpToNextLevel: next.xpRequired - xp,
    percent: Math.round((xpIntoLevel / xpForLevel) * 100),
  };
}

/** Did this XP change cross into a new level? Used to trigger the level-up animation + notification. */
export function didLevelUp(previousXP: number, newXP: number): boolean {
  return getLevelForXP(newXP).level > getLevelForXP(previousXP).level;
}

// ---------------------------------------------------------------------------
// XP & coin rules
// ---------------------------------------------------------------------------

export type Difficulty = "EASY" | "MEDIUM" | "HARD";

/** Base reward when a habit doesn't specify its own xpReward/coinReward. */
export const DIFFICULTY_BASE_REWARD: Record<Difficulty, { xp: number; coins: number }> = {
  EASY: { xp: 5, coins: 1 },
  MEDIUM: { xp: 10, coins: 2 },
  HARD: { xp: 18, coins: 4 },
};

/** A habit completion's status: fully done, or a partial (reduced) effort. */
export type CompletionStatus = "DONE" | "PARTIAL";

/**
 * A partial-completion day earns half the normal reward — enough to still
 * feel like progress (spec §7 "partial completion should still contribute
 * appropriately") without diluting the incentive to fully finish. Streaks
 * and streak-milestone bonuses are NOT scaled by this — see complete-habit.ts.
 */
export const PARTIAL_COMPLETION_RATIO = 0.5;

export function scaleRewardForStatus(
  reward: { xp: number; coins: number },
  status: CompletionStatus
): { xp: number; coins: number } {
  if (status !== "PARTIAL") return reward;
  return {
    // Math.max(1, ...) so a partial day never rounds down to "0 XP earned" —
    // showing up should always feel like something, even scaled down.
    xp: reward.xp > 0 ? Math.max(1, Math.round(reward.xp * PARTIAL_COMPLETION_RATIO)) : 0,
    coins: Math.round(reward.coins * PARTIAL_COMPLETION_RATIO),
  };
}

/** Milestone days that award a bonus on top of the normal completion reward. */
export const STREAK_MILESTONES = [3, 7, 14, 21, 30, 60, 100, 180, 365] as const;

export function streakMilestoneBonus(streak: number): { xp: number; coins: number } | null {
  const idx = STREAK_MILESTONES.indexOf(streak as (typeof STREAK_MILESTONES)[number]);
  if (idx === -1) return null;
  return { xp: 20 + idx * 15, coins: 10 + idx * 5 };
}

export const XP_RULES = {
  CHALLENGE_COMPLETION: { xp: 150, coins: 30 },
  GOAL_COMPLETION: { xp: 100, coins: 20 },
  COURSE_COMPLETION_BONUS: { xp: 100, coins: 25 },
  DEFAULT_LESSON_COMPLETION: { xp: 15, coins: 3 },
  COMMUNITY_SUPPORT_GIVEN: { xp: 2, coins: 0 },
  COMMUNITY_HELPFUL_COMMENT: { xp: 5, coins: 1 },
  // Flat, non-difficulty-scaled reward for finishing a Task (spec §4 — tasks
  // are one-time actions, not a habit-style streak system; §38 explicitly
  // forbids treating task completion as a bigger reward surface than habits).
  TASK_COMPLETION: { xp: 5, coins: 1 },
};

// ---------------------------------------------------------------------------
// Recovery Mode thresholds (paired with src/lib/recovery.ts)
// ---------------------------------------------------------------------------

/** Missed-day counts at which the dashboard/habit UI shifts tone. */
export const RECOVERY_THRESHOLDS = {
  RECOVERING_AFTER_MISSED_DAYS: 2,
  RESTART_AFTER_MISSED_DAYS: 4,
};

// ---------------------------------------------------------------------------
// Badge criteria evaluation
// ---------------------------------------------------------------------------

/** Shape stored in Badge.criteria (Json). Keep additive — new types only. */
export type BadgeCriteria =
  | { type: "STREAK"; threshold: number }
  | { type: "TOTAL_COMPLETIONS"; threshold: number }
  | { type: "CHALLENGES_COMPLETED"; threshold: number }
  | { type: "COURSES_COMPLETED"; threshold: number }
  | { type: "COMMUNITY_SUPPORT_GIVEN"; threshold: number }
  | { type: "GOALS_COMPLETED"; threshold: number };

/** The subset of a user's stats needed to check every criteria type above. */
export interface BadgeEvalStats {
  bestStreak: number;
  totalHabitCompletions: number;
  challengesCompleted: number;
  coursesCompleted: number;
  communitySupportGiven: number;
  goalsCompleted: number;
}

export function meetsBadgeCriteria(criteria: BadgeCriteria, stats: BadgeEvalStats): boolean {
  switch (criteria.type) {
    case "STREAK":
      return stats.bestStreak >= criteria.threshold;
    case "TOTAL_COMPLETIONS":
      return stats.totalHabitCompletions >= criteria.threshold;
    case "CHALLENGES_COMPLETED":
      return stats.challengesCompleted >= criteria.threshold;
    case "COURSES_COMPLETED":
      return stats.coursesCompleted >= criteria.threshold;
    case "COMMUNITY_SUPPORT_GIVEN":
      return stats.communitySupportGiven >= criteria.threshold;
    case "GOALS_COMPLETED":
      return stats.goalsCompleted >= criteria.threshold;
    default:
      return false;
  }
}
