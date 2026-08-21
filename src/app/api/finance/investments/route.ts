import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { investmentInputSchema } from "@/lib/validations/finance";
import { computeGain, getPortfolioSummary } from "@/lib/finance/investments";

export async function GET() {
  try {
    const session = await requireSession();
    const [investments, portfolio] = await Promise.all([
      prisma.investment.findMany({ where: { userId: session.user.id }, orderBy: { createdAt: "asc" } }),
      getPortfolioSummary(session.user.id),
    ]);
    return NextResponse.json({
      investments: investments.map((i) => ({ ...i, ...computeGain(i.amountInvested, i.currentValue) })),
      portfolio,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    const userId = session.user.id;
    if (!rateLimit(`finance-investment-create:${userId}`, 30, 60_000).success) {
      throw new ApiError(429, "Too many requests. Please slow down.");
    }

    const data = investmentInputSchema.parse(await req.json());
    const createData: Prisma.InvestmentUncheckedCreateInput = { ...data, userId };
    const investment = await prisma.investment.create({ data: createData });
    return NextResponse.json({ investment: { ...investment, ...computeGain(investment.amountInvested, investment.currentValue) } }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
