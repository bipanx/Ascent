import { prisma } from "@/lib/prisma";
import { formatMoney, safePercent } from "@/lib/money";
import { getPeriodRange } from "./period";
import { NotificationService } from "@/lib/notifications/service";

/** Fixed alert thresholds (money spec §10) — evaluated on every expense write. */
const THRESHOLDS = [50, 80, 100, 110] as const;

export interface BudgetStatus {
  id: string;
  category: string;
  period: string;
  amount: number; // minor units
  spent: number; // minor units
  remaining: number; // minor units, can be negative once over budget
  percentUsed: number;
}

async function spentForBudget(userId: string, category: string, start: Date, end: Date): Promise<number> {
  const agg = await prisma.financialTransaction.aggregate({
    where: { userId, type: "EXPENSE", category, date: { gte: start, lt: end } },
    _sum: { amount: true },
  });
  return agg._sum.amount ?? 0;
}

export async function getBudgetStatus(userId: string, budgetId: string, now = new Date()): Promise<BudgetStatus> {
  const budget = await prisma.budget.findFirstOrThrow({ where: { id: budgetId, userId } });
  const { start, end } = getPeriodRange(budget.period, now, budget.startDate, budget.endDate);
  const spent = await spentForBudget(userId, budget.category, start, end);
  return {
    id: budget.id,
    category: budget.category,
    period: budget.period,
    amount: budget.amount,
    spent,
    remaining: budget.amount - spent,
    percentUsed: safePercent(spent, budget.amount),
  };
}

/** All of a user's budgets with live spending computed against each (money spec §9). */
export async function getAllBudgetStatuses(userId: string, now = new Date()): Promise<BudgetStatus[]> {
  const budgets = await prisma.budget.findMany({ where: { userId }, orderBy: { createdAt: "asc" } });
  return Promise.all(
    budgets.map(async (budget) => {
      const { start, end } = getPeriodRange(budget.period, now, budget.startDate, budget.endDate);
      const spent = await spentForBudget(userId, budget.category, start, end);
      return {
        id: budget.id,
        category: budget.category,
        period: budget.period,
        amount: budget.amount,
        spent,
        remaining: budget.amount - spent,
        percentUsed: safePercent(spent, budget.amount),
      };
    })
  );
}

function alertMessage(category: string, threshold: number, status: BudgetStatus): { title: string; body: string } {
  const budgetStr = formatMoney(status.amount, "NPR");
  const spentStr = formatMoney(status.spent, "NPR");
  // Neutral language throughout (money spec §10) — never "failed"/"exceeded your limit" framing.
  if (threshold >= 110) {
    const overStr = formatMoney(status.spent - status.amount, "NPR");
    return {
      title: `${category} budget update`,
      body: `You've spent ${overStr} above this month's ${category} budget (${spentStr} of ${budgetStr}).`,
    };
  }
  if (threshold >= 100) {
    return { title: `${category} budget reached`, body: `You've reached your ${category} budget for this period (${spentStr} of ${budgetStr}).` };
  }
  if (threshold >= 80) {
    return { title: `${category} budget update`, body: `You're approaching your ${category} budget — ${spentStr} of ${budgetStr} used.` };
  }
  return { title: `${category} budget update`, body: `You've used half of your ${category} budget (${spentStr} of ${budgetStr}).` };
}

/**
 * Called right after an EXPENSE transaction is created (money spec §10).
 * Compares the category's percentUsed before vs. after the new expense so
 * a threshold notifies exactly once as it's crossed, not on every request.
 */
export async function checkBudgetThresholds(userId: string, category: string, now = new Date()): Promise<void> {
  const budget = await prisma.budget.findFirst({ where: { userId, category, period: "MONTHLY" } });
  if (!budget) return; // no budget set for this category — nothing to alert on

  const { start, end } = getPeriodRange(budget.period, now, budget.startDate, budget.endDate);
  const spent = await spentForBudget(userId, category, start, end);
  const percentAfter = safePercent(spent, budget.amount);

  // The just-created expense is already included in `spent` — subtract it
  // back out to get the "before" percentage this write crossed from.
  const lastTxn = await prisma.financialTransaction.findFirst({
    where: { userId, type: "EXPENSE", category, date: { gte: start, lt: end } },
    orderBy: { createdAt: "desc" },
  });
  const percentBefore = safePercent(spent - (lastTxn?.amount ?? 0), budget.amount);

  const crossed = THRESHOLDS.filter((t) => percentBefore < t && percentAfter >= t).pop();
  if (crossed === undefined) return;

  const status: BudgetStatus = { id: budget.id, category, period: budget.period, amount: budget.amount, spent, remaining: budget.amount - spent, percentUsed: percentAfter };
  const { title, body } = alertMessage(category, crossed, status);
  await NotificationService.notify(userId, "BUDGET_ALERT", title, body, "/money/budget");
}
