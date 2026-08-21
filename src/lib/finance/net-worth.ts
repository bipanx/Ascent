import { prisma } from "@/lib/prisma";

export interface NetWorthBreakdown {
  savingsTotal: number;
  investmentsTotal: number;
  manualAssets: { id: string; name: string; type: string; value: number }[];
  manualAssetsTotal: number;
  totalAssets: number;
  liabilities: { id: string; name: string; type: string; balance: number }[];
  totalLiabilities: number;
  netWorth: number;
}

/**
 * Assets minus liabilities (money spec §19). Savings and Investments are
 * summed live from their own modules rather than re-entered manually —
 * `Asset` only covers things not tracked elsewhere (cash on hand,
 * property, etc.), so nothing is ever double-counted.
 */
export async function getNetWorth(userId: string): Promise<NetWorthBreakdown> {
  const [savingsGoals, investments, assets, liabilities] = await Promise.all([
    prisma.savingsGoal.findMany({ where: { userId }, select: { currentAmount: true } }),
    prisma.investment.findMany({ where: { userId }, select: { currentValue: true } }),
    prisma.asset.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
    prisma.liability.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
  ]);

  const savingsTotal = savingsGoals.reduce((sum, g) => sum + g.currentAmount, 0);
  const investmentsTotal = investments.reduce((sum, i) => sum + i.currentValue, 0);
  const manualAssetsTotal = assets.reduce((sum, a) => sum + a.value, 0);
  const totalAssets = savingsTotal + investmentsTotal + manualAssetsTotal;
  const totalLiabilities = liabilities.reduce((sum, l) => sum + l.balance, 0);

  return {
    savingsTotal,
    investmentsTotal,
    manualAssets: assets,
    manualAssetsTotal,
    totalAssets,
    liabilities,
    totalLiabilities,
    netWorth: totalAssets - totalLiabilities,
  };
}
