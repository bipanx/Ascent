import { prisma } from "@/lib/prisma";
import { AIService } from "@/lib/ai/service";
import { safePercent } from "@/lib/money";
import { startOfMonth, endOfMonth } from "./period";
import { getSpendingByCategory } from "./queries";
import { getPortfolioSummary } from "./investments";

/**
 * The AI-generated "August Financial Review" (money spec §27) — generated
 * once per calendar month and cached in MonthlyFinancialReview, exactly
 * mirroring getOrCreateWeeklyReview/getOrCreateDailyPlan (src/lib/weekly-review.ts,
 * src/lib/daily-plan.ts) rather than a cron job (this app has no scheduler).
 */
export async function getOrCreateMonthlyFinancialReview(userId: string, now = new Date()) {
  const month = startOfMonth(now);

  const existing = await prisma.monthlyFinancialReview.findUnique({ where: { userId_month: { userId, month } } });
  if (existing) return existing;

  const start = month;
  const end = endOfMonth(now);

  const [income, expense, savedAgg, topCategories, portfolio, topGoal] = await Promise.all([
    prisma.financialTransaction.aggregate({ where: { userId, type: "INCOME", date: { gte: start, lte: end } }, _sum: { amount: true } }),
    prisma.financialTransaction.aggregate({ where: { userId, type: "EXPENSE", date: { gte: start, lte: end } }, _sum: { amount: true } }),
    prisma.savingsContribution.aggregate({ where: { userId, type: "CONTRIBUTION", date: { gte: start, lte: end } }, _sum: { amount: true } }),
    getSpendingByCategory(userId, start, end),
    getPortfolioSummary(userId),
    prisma.savingsGoal.findFirst({ where: { userId, status: "ACTIVE" }, orderBy: { updatedAt: "desc" } }),
  ]);

  const stats = {
    income: income._sum.amount ?? 0,
    expenses: expense._sum.amount ?? 0,
    saved: savedAgg._sum.amount ?? 0,
    invested: portfolio.totalCurrentValue,
    topCategory: topCategories[0]?.category ?? null,
    topCategoryAmount: topCategories[0]?.amount ?? null,
    savingsGoalProgress: topGoal ? safePercent(topGoal.currentAmount, topGoal.targetAmount) : null,
    investmentReturnPercent: portfolio.returnPercent,
  };

  const aiSummary = await AIService.generateMonthlyFinancialReview(userId, stats);

  try {
    return await prisma.monthlyFinancialReview.create({ data: { userId, month, ...stats, aiSummary } });
  } catch {
    // Race with another concurrent first-load of the same month — the
    // unique constraint wins, so just read what's already there.
    return prisma.monthlyFinancialReview.findUniqueOrThrow({ where: { userId_month: { userId, month } } });
  }
}
