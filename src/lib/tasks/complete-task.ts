import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api";
import { XP_RULES, getLevelForXP, didLevelUp } from "@/lib/gamification";
import { NotificationService } from "@/lib/notifications/service";

export interface CompleteTaskResult {
  xpEarned: number;
  coinsEarned: number;
  leveledUp: boolean;
  newLevel: number;
}

/**
 * The single entry point for "mark a task DONE" — deliberately separate
 * from completeHabit() (src/lib/habits/complete-habit.ts) because tasks
 * never touch a streak (spec §4/§9). Still transactional and idempotent
 * for the same reasons: this can be triggered from the task list, the
 * Today view, or the AI quick check-in popup's DONE button.
 */
export async function completeTask(userId: string, taskId: string): Promise<CompleteTaskResult> {
  const result = await prisma.$transaction(async (tx) => {
    const task = await tx.task.findFirst({ where: { id: taskId, userId } });
    if (!task) throw new ApiError(404, "Task not found.");
    if (task.status === "DONE") throw new ApiError(409, "This task is already done.");
    if (task.status === "CANCELLED") throw new ApiError(400, "This task was cancelled.");

    const { xp: xpEarned, coins: coinsEarned } = XP_RULES.TASK_COMPLETION;

    await tx.task.update({
      where: { id: taskId },
      data: { status: "DONE", completedAt: new Date(), xpEarned, coinsEarned },
    });

    await tx.xPTransaction.create({
      data: { userId, amount: xpEarned, reason: `Completed "${task.title}"`, sourceType: "TASK", sourceId: taskId },
    });
    await tx.coinTransaction.create({
      data: { userId, amount: coinsEarned, reason: `Completed "${task.title}"`, sourceType: "TASK", sourceId: taskId },
    });

    const profile = await tx.profile.findUniqueOrThrow({ where: { userId } });
    const previousXP = profile.xp;
    const newXP = previousXP + xpEarned;
    const leveledUp = didLevelUp(previousXP, newXP);
    const newLevel = getLevelForXP(newXP).level;

    await tx.profile.update({
      where: { userId },
      data: { xp: newXP, coins: profile.coins + coinsEarned, level: newLevel },
    });

    return { xpEarned, coinsEarned, leveledUp, newLevel } satisfies CompleteTaskResult;
  });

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

/**
 * "Not done" — records the miss without punishing the user (spec §10).
 * Distinct from completeTask(): no XP/coins, no notification, just a
 * status update the Today view and AI coach can read back.
 */
export async function markTaskNotDone(userId: string, taskId: string): Promise<void> {
  const task = await prisma.task.findFirst({ where: { id: taskId, userId } });
  if (!task) throw new ApiError(404, "Task not found.");
  if (task.status === "DONE" || task.status === "CANCELLED") {
    throw new ApiError(400, "This task can't be marked not-done anymore.");
  }
  await prisma.task.update({ where: { id: taskId }, data: { status: "SKIPPED" } });
}
