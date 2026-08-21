import { prisma } from "@/lib/prisma";
import { formatMoney, safePercent } from "@/lib/money";
import { NotificationService } from "@/lib/notifications/service";
import { ApiError } from "@/lib/api";

/** Fixed milestone thresholds (money spec §12-13). */
const MILESTONES = [25, 50, 75, 100] as const;

/**
 * Applies a contribution/withdrawal to a SavingsGoal (money spec §13):
 * recomputes `currentAmount` transactionally so the goal and its
 * contribution history can never drift apart, then fires a milestone
 * notification if this contribution newly crossed 25/50/75/100%.
 */
export async function applyContribution(
  userId: string,
  savingsGoalId: string,
  amount: number,
  type: "CONTRIBUTION" | "WITHDRAWAL",
  note?: string | null,
  date?: Date
) {
  const goal = await prisma.savingsGoal.findFirst({ where: { id: savingsGoalId, userId } });
  if (!goal) throw new ApiError(404, "Savings goal not found.");

  const delta = type === "WITHDRAWAL" ? -amount : amount;
  const percentBefore = safePercent(goal.currentAmount, goal.targetAmount);
  const newAmount = Math.max(0, goal.currentAmount + delta);
  const percentAfter = safePercent(newAmount, goal.targetAmount);

  const [contribution, updatedGoal] = await prisma.$transaction([
    prisma.savingsContribution.create({
      data: { savingsGoalId, userId, type, amount, note: note ?? null, date: date ?? new Date() },
    }),
    prisma.savingsGoal.update({
      where: { id: savingsGoalId },
      data: {
        currentAmount: newAmount,
        status: newAmount >= goal.targetAmount && goal.status === "ACTIVE" ? "COMPLETED" : goal.status,
      },
    }),
  ]);

  if (type === "CONTRIBUTION") {
    const crossed = MILESTONES.filter((m) => percentBefore < m && percentAfter >= m).pop();
    if (crossed !== undefined) {
      const body =
        crossed >= 100
          ? `You've reached your "${goal.name}" savings goal — ${formatMoney(newAmount, "NPR")} of ${formatMoney(goal.targetAmount, "NPR")}.`
          : `"${goal.name}" is ${crossed}% funded — ${formatMoney(newAmount, "NPR")} of ${formatMoney(goal.targetAmount, "NPR")}.`;
      await NotificationService.notify(userId, "SAVINGS_MILESTONE", `Savings milestone: ${goal.name}`, body, "/money/savings");
    }
  }

  return { contribution, goal: updatedGoal };
}
