import { prisma } from "@/lib/prisma";
import { safePercent } from "@/lib/money";
import { ApiError } from "@/lib/api";

export interface InvestmentGain {
  gain: number; // minor units, current value - invested (can be negative)
  returnPercent: number; // safePercent-guarded — 0 when nothing was invested (money spec §18/§41)
}

/**
 * Return % = (currentValue - amountInvested) / amountInvested × 100 (money
 * spec §18), computed by the backend — never asked of the AI (spec §41).
 */
export function computeGain(amountInvested: number, currentValue: number): InvestmentGain {
  const gain = currentValue - amountInvested;
  return { gain, returnPercent: safePercent(gain, amountInvested) };
}

export interface PortfolioSummary {
  totalInvested: number;
  totalCurrentValue: number;
  totalGain: number;
  returnPercent: number;
  breakdown: { type: string; currentValue: number; percentOfPortfolio: number }[];
}

export async function getPortfolioSummary(userId: string): Promise<PortfolioSummary> {
  const investments = await prisma.investment.findMany({ where: { userId } });
  const totalInvested = investments.reduce((sum, i) => sum + i.amountInvested, 0);
  const totalCurrentValue = investments.reduce((sum, i) => sum + i.currentValue, 0);
  const { gain: totalGain, returnPercent } = computeGain(totalInvested, totalCurrentValue);

  const byType = new Map<string, number>();
  for (const inv of investments) byType.set(inv.type, (byType.get(inv.type) ?? 0) + inv.currentValue);

  const breakdown = Array.from(byType.entries()).map(([type, currentValue]) => ({
    type,
    currentValue,
    percentOfPortfolio: safePercent(currentValue, totalCurrentValue),
  }));

  return { totalInvested, totalCurrentValue, totalGain, returnPercent, breakdown };
}

/** Manually updates an investment's current value (money spec §18), recording history for the Performance view. */
export async function updateInvestmentValue(userId: string, investmentId: string, newValue: number, note?: string | null) {
  const investment = await prisma.investment.findFirst({ where: { id: investmentId, userId } });
  if (!investment) throw new ApiError(404, "Investment not found.");

  const [update, updated] = await prisma.$transaction([
    prisma.investmentValueUpdate.create({
      data: { investmentId, userId, previousValue: investment.currentValue, newValue, note: note ?? null },
    }),
    prisma.investment.update({ where: { id: investmentId }, data: { currentValue: newValue } }),
  ]);

  return { update, investment: updated };
}
