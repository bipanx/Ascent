/**
 * Recovery Mode — the product's core "you don't need to be perfect, you
 * need to keep progressing" principle (spec §2), implemented as a single
 * shared helper so the dashboard, habit cards, and AI coach all speak with
 * the same voice instead of each screen inventing its own copy.
 *
 * Deliberately NOT punitive: missing days never shows "streak broken" —
 * it shows a tier of encouragement and a concrete, smaller next action.
 */

export type RecoveryTier = "on-track" | "recovering" | "restart";

export interface RecoveryStatus {
  tier: RecoveryTier;
  missedDays: number;
  headline: string;
  message: string;
  /** Suggested smaller action to lower the barrier back in, when relevant. */
  suggestion: string | null;
}

const RECOVERING_AFTER = 2;
const RESTART_AFTER = 4;

/**
 * @param missedDays consecutive days a habit (or all habits) went
 *   uncompleted, counting back from today.
 * @param habitName optional habit name to personalize the copy.
 */
export function getRecoveryStatus(missedDays: number, habitName?: string): RecoveryStatus {
  const subject = habitName ? `your "${habitName}" habit` : "a few habits";

  if (missedDays <= 0) {
    return {
      tier: "on-track",
      missedDays,
      headline: "You're on track",
      message: "Keep the momentum going today.",
      suggestion: null,
    };
  }

  if (missedDays < RECOVERING_AFTER) {
    return {
      tier: "on-track",
      missedDays,
      headline: "One day slipped — that's normal",
      message: `You missed ${subject} yesterday. One missed day doesn't undo your progress.`,
      suggestion: "Complete it today to keep building.",
    };
  }

  if (missedDays < RESTART_AFTER) {
    return {
      tier: "recovering",
      missedDays,
      headline: "You've had a difficult few days",
      message: `You've missed ${subject} for ${missedDays} days. That happens — the goal now is just to restart, not to catch up all at once.`,
      suggestion: "Let's restart with a smaller goal today.",
    };
  }

  return {
    tier: "restart",
    missedDays,
    headline: "Let's begin again, gently",
    message: `It's been ${missedDays} days since ${subject} last happened. Nothing about your progress before this is erased — restarting is the whole system working as intended.`,
    suggestion: "Pick one small version of this habit and do it today.",
  };
}

/** Given a habit's lastCompletedAt, compute consecutive missed calendar days versus today. */
export function missedDaysSince(lastCompletedAt: Date | null, now: Date = new Date()): number {
  if (!lastCompletedAt) return 0;
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfLast = new Date(
    lastCompletedAt.getFullYear(),
    lastCompletedAt.getMonth(),
    lastCompletedAt.getDate()
  );
  const diffDays = Math.round((startOfToday.getTime() - startOfLast.getTime()) / 86_400_000);
  // Completed today or yesterday (still within grace) → no missed days yet.
  return Math.max(0, diffDays - 1);
}
