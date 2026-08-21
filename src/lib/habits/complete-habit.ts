import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api";
import { missedDaysSince, getRecoveryStatus } from "@/lib/recovery";
import {
  DIFFICULTY_BASE_REWARD,
  type Difficulty,
  streakMilestoneBonus,
  getLevelForXP,
  didLevelUp,
  meetsBadgeCriteria,
  type BadgeCriteria,
  type BadgeEvalStats,
  type CompletionStatus,
  scaleRewardForStatus,
} from "@/lib/gamification";
import { NotificationService } from "@/lib/notifications/service";

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export interface CompleteHabitResult {
  status: CompletionStatus;
  xpEarned: number;
  coinsEarned: number;
  habitStreak: number;
  overallStreak: number;
  leveledUp: boolean;
  newLevel: number;
  newBadges: { key: string; name: string; icon: string }[];
  recovery: ReturnType<typeof getRecoveryStatus> | null;
}

/**
 * The single entry point for "mark a habit done" — every XP/coin/streak/
 * badge/level rule in the product funnels through here (spec §8, §9) so
 * completing a habit from the dashboard, the habit detail page, or a
 * course "habit assignment" lesson all behave identically.
 *
 * `status` defaults to "DONE". A "PARTIAL" completion still advances the
 * streak exactly like a full one (spec §7/§9 — showing up is what matters,
 * not perfection) but earns a scaled-down reward for that single day. The
 * existing habitId+date uniqueness guard below is what prevents a user from
 * completing DONE then PARTIAL (or vice versa) the same day to double-dip.
 */
export async function completeHabit(
  userId: string,
  habitId: string,
  opts: { note?: string; durationMinutes?: number; status?: CompletionStatus } = {}
): Promise<CompleteHabitResult> {
  const status: CompletionStatus = opts.status ?? "DONE";
  const result = await prisma.$transaction(async (tx) => {
    const habit = await tx.habit.findFirst({ where: { id: habitId, userId } });
    if (!habit) throw new ApiError(404, "Habit not found.");
    if (habit.status !== "ACTIVE") throw new ApiError(400, "This habit isn't active right now.");

    const today = startOfDay(new Date());
    const existing = await tx.habitCompletion.findUnique({
      where: { habitId_date: { habitId, date: today } },
    });
    if (existing) throw new ApiError(409, "Already completed today.");

    // --- XP / coins for this completion -----------------------------------
    const base = DIFFICULTY_BASE_REWARD[(habit.difficulty as Difficulty) ?? "MEDIUM"];
    const rawReward = { xp: habit.xpReward || base.xp, coins: habit.coinReward || base.coins };
    let { xp: xpEarned, coins: coinsEarned } = scaleRewardForStatus(rawReward, status);

    // --- per-habit streak ----------------------------------------------------
    // A PARTIAL day counts the same as DONE for streak purposes — only the
    // reward amount below is scaled down, not whether the day "counts".
    const habitMissed = habit.lastCompletedAt ? missedDaysSince(habit.lastCompletedAt, today) : 0;
    const newHabitStreak = !habit.lastCompletedAt || habitMissed === 0 ? habit.currentStreak + 1 : 1;
    const newHabitBestStreak = Math.max(habit.bestStreak, newHabitStreak);

    await tx.habitCompletion.create({
      data: { habitId, userId, date: today, status, note: opts.note, durationMinutes: opts.durationMinutes, xpEarned, coinsEarned },
    });

    await tx.habit.update({
      where: { id: habitId },
      data: { currentStreak: newHabitStreak, bestStreak: newHabitBestStreak, lastCompletedAt: today },
    });

    // --- overall (account-level) streak, driving the dashboard flame -------
    const userStreak = await tx.userStreak.upsert({
      where: { userId },
      create: { userId, currentStreak: 1, bestStreak: 1, lastActiveDate: today },
      update: {},
    });

    let overallStreak = userStreak.currentStreak;
    if (userStreak.lastActiveDate?.getTime() !== today.getTime()) {
      const overallMissed = userStreak.lastActiveDate ? missedDaysSince(userStreak.lastActiveDate, today) : 0;
      overallStreak = !userStreak.lastActiveDate || overallMissed === 0 ? userStreak.currentStreak + 1 : 1;
      const overallBest = Math.max(userStreak.bestStreak, overallStreak);
      await tx.userStreak.update({
        where: { userId },
        data: { currentStreak: overallStreak, bestStreak: overallBest, lastActiveDate: today },
      });
    }

    // --- streak milestone bonus --------------------------------------------
    const milestone = streakMilestoneBonus(newHabitStreak);
    if (milestone) {
      xpEarned += milestone.xp;
      coinsEarned += milestone.coins;
      await tx.xPTransaction.create({
        data: {
          userId,
          amount: milestone.xp,
          reason: `${newHabitStreak}-day streak on "${habit.name}"`,
          sourceType: "STREAK",
          sourceId: habitId,
        },
      });
      await tx.coinTransaction.create({
        data: {
          userId,
          amount: milestone.coins,
          reason: `${newHabitStreak}-day streak on "${habit.name}"`,
          sourceType: "STREAK",
          sourceId: habitId,
        },
      });
    }

    await tx.xPTransaction.create({
      data: { userId, amount: xpEarned - (milestone?.xp ?? 0), reason: `Completed "${habit.name}"`, sourceType: "HABIT", sourceId: habitId },
    });
    await tx.coinTransaction.create({
      data: { userId, amount: coinsEarned - (milestone?.coins ?? 0), reason: `Completed "${habit.name}"`, sourceType: "HABIT", sourceId: habitId },
    });

    // --- apply XP/coins to profile + detect level-up ------------------------
    const profile = await tx.profile.findUniqueOrThrow({ where: { userId } });
    const previousXP = profile.xp;
    const newXP = previousXP + xpEarned;
    const newCoins = profile.coins + coinsEarned;
    const leveledUp = didLevelUp(previousXP, newXP);
    const newLevel = getLevelForXP(newXP).level;

    await tx.profile.update({ where: { userId }, data: { xp: newXP, coins: newCoins, level: newLevel } });

    // --- badge evaluation -----------------------------------------------------
    const [totalHabitCompletions, challengesCompleted, coursesCompleted, communitySupportGiven, goalsCompleted, unlockedBadgeIds] =
      await Promise.all([
        tx.habitCompletion.count({ where: { userId } }),
        tx.challengeParticipant.count({ where: { userId, status: "COMPLETED" } }),
        tx.courseProgress.count({ where: { userId, status: "COMPLETED" } }),
        tx.support.count({ where: { userId } }),
        tx.goal.count({ where: { userId, status: "COMPLETED" } }),
        tx.userBadge.findMany({ where: { userId }, select: { badgeId: true } }),
      ]);

    const stats: BadgeEvalStats = {
      bestStreak: Math.max(newHabitBestStreak, userStreak.bestStreak, overallStreak),
      totalHabitCompletions,
      challengesCompleted,
      coursesCompleted,
      communitySupportGiven,
      goalsCompleted,
    };

    const unlockedIds = new Set(unlockedBadgeIds.map((b) => b.badgeId));
    const candidateBadges = await tx.badge.findMany({ where: { id: { notIn: [...unlockedIds] } } });

    const newBadges: { key: string; name: string; icon: string }[] = [];
    for (const badge of candidateBadges) {
      if (meetsBadgeCriteria(badge.criteria as unknown as BadgeCriteria, stats)) {
        await tx.userBadge.create({ data: { userId, badgeId: badge.id } });
        if (badge.xpReward || badge.coinReward) {
          await tx.profile.update({
            where: { userId },
            data: { xp: { increment: badge.xpReward }, coins: { increment: badge.coinReward } },
          });
        }
        newBadges.push({ key: badge.key, name: badge.name, icon: badge.icon });
      }
    }

    const recovery = habitMissed > 0 ? getRecoveryStatus(0, habit.name) : null;

    return {
      status,
      xpEarned,
      coinsEarned,
      habitStreak: newHabitStreak,
      overallStreak,
      leveledUp,
      newLevel,
      newBadges,
      recovery,
    } satisfies CompleteHabitResult;
  });

  // Side effects outside the transaction — never let a notification failure
  // roll back a real completion.
  for (const badge of result.newBadges) {
    await NotificationService.notify(
      userId,
      "ACHIEVEMENT",
      `Badge unlocked: ${badge.name}`,
      `You've unlocked the "${badge.name}" badge.`,
      "/rewards"
    );
  }
  if (result.leveledUp) {
    await NotificationService.notify(
      userId,
      "ACHIEVEMENT",
      `Level up! You're now Level ${result.newLevel}`,
      `Your consistency pushed you to Level ${result.newLevel}.`,
      "/rewards"
    );
  }

  return result;
}
