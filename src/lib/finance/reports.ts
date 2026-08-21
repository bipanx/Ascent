import { prisma } from "@/lib/prisma";
import { getSpendingByCategory } from "./queries";
import { getAllBudgetStatuses } from "./budget";
import { getPortfolioSummary } from "./investments";
import type { ReportPeriod } from "./period";
import { resolveReportPeriod } from "./period";

function bucketKey(date: Date, granularity: "day" | "week" | "month"): string {
  if (granularity === "month") return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  if (granularity === "week") {
    const start = new Date(date);
    const dayIndex = start.getDay();
    start.setDate(start.getDate() - ((dayIndex + 6) % 7)); // Monday of that week
    return start.toISOString().slice(0, 10);
  }
  return date.toISOString().slice(0, 10);
}

function pickGranularity(start: Date, end: Date): "day" | "week" | "month" {
  const days = (end.getTime() - start.getTime()) / 86_400_000;
  if (days <= 31) return "day";
  if (days <= 120) return "week";
  return "month";
}

/**
 * The Reports page's data (money spec §21) — one call assembling every
 * chart section: income vs expenses over time, spending by category,
 * savings trend, investment value, and budget performance. Chart-ready
 * (pre-bucketed, mobile-friendly point counts) rather than raw rows.
 */
export async function getFinancialReport(userId: string, period: ReportPeriod, now = new Date(), from?: Date, to?: Date) {
  const { start, end } = resolveReportPeriod(period, now, from, to);
  const granularity = pickGranularity(start, end);

  const [transactions, contributions, spendingByCategory, budgets, portfolio] = await Promise.all([
    prisma.financialTransaction.findMany({ where: { userId, date: { gte: start, lt: end } }, orderBy: { date: "asc" } }),
    prisma.savingsContribution.findMany({ where: { userId, type: "CONTRIBUTION", date: { gte: start, lt: end } }, orderBy: { date: "asc" } }),
    getSpendingByCategory(userId, start, end),
    getAllBudgetStatuses(userId, now),
    getPortfolioSummary(userId),
  ]);

  const incomeExpenseBuckets = new Map<string, { income: number; expenses: number }>();
  for (const t of transactions) {
    const key = bucketKey(t.date, granularity);
    const bucket = incomeExpenseBuckets.get(key) ?? { income: 0, expenses: 0 };
    if (t.type === "INCOME") bucket.income += t.amount;
    else bucket.expenses += t.amount;
    incomeExpenseBuckets.set(key, bucket);
  }
  const incomeVsExpenseSeries = Array.from(incomeExpenseBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([bucket, v]) => ({ bucket, ...v }));

  let cumulative = 0;
  const savingsTrend = (() => {
    const buckets = new Map<string, number>();
    for (const c of contributions) {
      const key = bucketKey(c.date, granularity);
      buckets.set(key, (buckets.get(key) ?? 0) + c.amount);
    }
    return Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([bucket, amount]) => {
        cumulative += amount;
        return { bucket, amount, cumulative };
      });
  })();

  const totalIncome = transactions.filter((t) => t.type === "INCOME").reduce((s, t) => s + t.amount, 0);
  const totalExpenses = transactions.filter((t) => t.type === "EXPENSE").reduce((s, t) => s + t.amount, 0);
  const totalSaved = contributions.reduce((s, c) => s + c.amount, 0);

  return {
    period: { start: start.toISOString(), end: end.toISOString(), granularity },
    totals: { income: totalIncome, expenses: totalExpenses, saved: totalSaved, investmentValue: portfolio.totalCurrentValue },
    incomeVsExpenseSeries,
    spendingByCategory,
    savingsTrend,
    investmentValue: { totalCurrentValue: portfolio.totalCurrentValue, totalGain: portfolio.totalGain, returnPercent: portfolio.returnPercent },
    budgetPerformance: budgets,
  };
}
