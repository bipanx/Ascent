import { getFinancialOverview, getSavingsGoals } from "@/lib/finance/queries";
import { getNetWorth } from "@/lib/finance/net-worth";
import type { FinancialSnapshot } from "./types";

/**
 * Detects a financial *question* ("How much did I spend?", "How are my
 * investments doing?" — money spec §23) so AIService.chat() can fetch real
 * numbers for just this turn. Deliberately separate from the
 * spend/save-verb patterns in providers/mock.ts, which detect something to
 * *log*, not ask about.
 */
// Word-stem patterns (e.g. `invest\w*` matches invest/investing/investment/
// investments) rather than an exact-word alternation — an earlier version
// of this pattern silently failed to match "investments" because none of
// its `\b`-terminated alternatives ended on a word boundary within that word.
const FINANCIAL_QUESTION_PATTERN =
  /\b(spen(d|t|ding)|budget\w*|sav(e|ed|ing|ings)|invest\w*|portfolio|net worth|emergency fund|financial)\b/i;

export function isFinancialQuestion(message: string): boolean {
  return FINANCIAL_QUESTION_PATTERN.test(message);
}

/**
 * Builds the one-turn financial snapshot (money spec §33 — only the data
 * needed for this question, never the full transaction table).
 */
export async function buildFinancialSnapshot(userId: string): Promise<FinancialSnapshot> {
  const [overview, savingsGoals, netWorth] = await Promise.all([
    getFinancialOverview(userId),
    getSavingsGoals(userId),
    getNetWorth(userId),
  ]);

  return {
    incomeThisMonth: overview.incomeThisMonth,
    spentThisMonth: overview.spentThisMonth,
    savedThisMonth: overview.savedThisMonth,
    investmentValue: overview.investmentValue,
    investmentReturnPercent: overview.investmentReturnPercent,
    budget: overview.budget,
    topSpending: overview.topSpending,
    savingsGoals: savingsGoals.map((g) => ({ name: g.name, currentAmount: g.currentAmount, targetAmount: g.targetAmount, percentComplete: g.percentComplete })),
    netWorth: netWorth.netWorth,
    currency: "NPR",
  };
}
