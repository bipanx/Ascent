import { NextRequest, NextResponse } from "next/server";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { investmentValueUpdateSchema } from "@/lib/validations/finance";
import { updateInvestmentValue, computeGain } from "@/lib/finance/investments";

type Params = { params: Promise<{ id: string }> };

/** Manually updates an investment's current value (money spec §18), recording history. */
export async function POST(req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const userId = session.user.id;
    const { id } = await params;
    if (!rateLimit(`finance-investment-value:${userId}`, 30, 60_000).success) {
      throw new ApiError(429, "Too many requests. Please slow down.");
    }

    const data = investmentValueUpdateSchema.parse(await req.json());
    const { investment } = await updateInvestmentValue(userId, id, data.currentValue, data.note);
    return NextResponse.json({ investment: { ...investment, ...computeGain(investment.amountInvested, investment.currentValue) } });
  } catch (error) {
    return handleApiError(error);
  }
}
