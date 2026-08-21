import { prisma } from "@/lib/prisma";
import { safePercent } from "@/lib/money";
import { startOfMonth, endOfMonth, startOfLastMonth, endOfLastMonth } from "./period";
import { getAllBudgetStatuses } from "./budget";
import { getPortfolioSummary } from "./investments";
import { getNetWorth } from "./net-worth";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Read-only finance data functions (money spec §33) — the only surface the
 * AI Coach (and the Money Overview page / dashboard card) reads financial
 * data through. Each returns only what it's named for; nothing here dumps
 * the full transaction table. Every function is `userId`-scoped.
 */

async function monthTotals(userId: string, start: Date, end: Date) {
  const [income, expense] = await Promise.all([
    prisma.financialTransaction.aggregate({ where: { userId, type: "INCOME", date: { gte: start, lte: end } }, _sum: { amount: true } }),
    prisma.financialTransaction.aggregate({ where: { userId, type: "EXPENSE", date: { gte: start, lte: end } }, _sum: { amount: true } }),
  ]);
  return { income: income._sum.amount ?? 0, expense: expense._sum.amount ?? 0 };
}

export async function getSpendingByCategory(userId: string, start: Date, end: Date) {
  const rows = await prisma.financialTransaction.groupBy({
    by: ["category"],
    where: { userId, type: "EXPENSE", date: { gte: start, lte: end } },
    _sum: { amount: true },
  });
  const total = rows.reduce((sum, r) => sum + (r._sum.amount ?? 0), 0);
  return rows
    .map((r) => ({ category: r.category, amount: r._sum.amount ?? 0, percentOfTotal: safePercent(r._sum.amount ?? 0, total) }))
    .sort((a, b) => b.amount - a.amount);
}

export async function getTransactions(
  userId: string,
  filters: {
    type?: "INCOME" | "EXPENSE";
    category?: string;
    from?: Date;
    to?: Date;
    minAmount?: number;
    maxAmount?: number;
    search?: string;
  } = {},
  take = 50
) {
  const where: Prisma.FinancialTransactionWhereInput = {
    userId,
    ...(filters.type ? { type: filters.type } : {}),
    ...(filters.category ? { category: filters.category } : {}),
    ...(filters.from || filters.to ? { date: { gte: filters.from, lte: filters.to } } : {}),
    ...(filters.minAmount !== undefined || filters.maxAmount !== undefined
      ? { amount: { gte: filters.minAmount, lte: filters.maxAmount } }
      : {}),
    ...(filters.search ? { OR: [{ description: { contains: filters.search } }, { notes: { contains: filters.search } }, { category: { contains: filters.search } }] } : {}),
  };
  return prisma.financialTransaction.findMany({ where, orderBy: [{ date: "desc" }, { createdAt: "desc" }], take });
}

export async function getSavingsGoals(userId: string) {
  const goals = await prisma.savingsGoal.findMany({ where: { userId }, orderBy: { createdAt: "asc" } });
  return goals.map((g) => ({ ...g, percentComplete: safePercent(g.currentAmount, g.targetAmount) }));
}

/**
 * The Money Overview screen's data (money spec §3) and the AI's
 * `getFinancialOverview()` tool — one source of truth for both, plus the
 * dashboard's compact Money card (money spec §36).
 */
export async function getFinancialOverview(userId: string, now = new Date()) {
  const start = startOfMonth(now);
  const end = endOfMonth(now);

  const [{ income, expense }, savingsGoals, portfolio, budgets, topSpending, contributionsAgg] = await Promise.all([
    monthTotals(userId, start, end),
    prisma.savingsGoal.findMany({ where: { userId, status: "ACTIVE" }, orderBy: { updatedAt: "desc" }, take: 1 }),
    getPortfolioSummary(userId),
    getAllBudgetStatuses(userId, now),
    getSpendingByCategory(userId, start, end),
    prisma.savingsContribution.aggregate({
      where: { userId, type: "CONTRIBUTION", date: { gte: start, lte: end } },
      _sum: { amount: true },
    }),
  ]);

  const totalBudget = budgets.reduce((sum, b) => sum + b.amount, 0);
  const totalSpentAgainstBudget = budgets.reduce((sum, b) => sum + b.spent, 0);
  const topGoal = savingsGoals[0] ?? null;

  return {
    incomeThisMonth: income,
    spentThisMonth: expense,
    savedThisMonth: contributionsAgg._sum.amount ?? 0,
    investedTotal: portfolio.totalCurrentValue,
    budget: { spent: totalSpentAgainstBudget, total: totalBudget, percentUsed: safePercent(totalSpentAgainstBudget, totalBudget) },
    topSavingsGoal: topGoal
      ? { id: topGoal.id, name: topGoal.name, currentAmount: topGoal.currentAmount, targetAmount: topGoal.targetAmount, percentComplete: safePercent(topGoal.currentAmount, topGoal.targetAmount) }
      : null,
    investmentValue: portfolio.totalCurrentValue,
    investmentReturnPercent: portfolio.returnPercent,
    topSpending: topSpending.slice(0, 3),
  };
}

export async function getSpendingInsights(userId: string, now = new Date()) {
  const thisMonth = await getSpendingByCategory(userId, startOfMonth(now), endOfMonth(now));
  const lastMonth = await getSpendingByCategory(userId, startOfLastMonth(now), endOfLastMonth(now));
  const totalThis = thisMonth.reduce((s, c) => s + c.amount, 0);
  const totalLast = lastMonth.reduce((s, c) => s + c.amount, 0);
  const top = thisMonth[0] ?? null;

  // Purely descriptive analytics (money spec §22) — never framed as advice.
  const insights: string[] = [];
  if (top) insights.push(`You spent the most on ${top.category} this month (${top.percentOfTotal}% of recorded expenses).`);
  if (totalLast > 0) {
    const diff = totalThis - totalLast;
    if (diff !== 0) insights.push(diff < 0 ? `You spent less this month than last month.` : `You spent more this month than last month.`);
  }
  return { thisMonth, lastMonth, insights };
}

export { getAllBudgetStatuses as getBudgetStatuses, getPortfolioSummary as getInvestmentPortfolio, getNetWorth };
