import { NextResponse } from "next/server";
import { requireSession, handleApiError } from "@/lib/api";
import { getFinancialOverview } from "@/lib/finance/queries";
import { getNetWorth } from "@/lib/finance/net-worth";

export async function GET() {
  try {
    const session = await requireSession();
    const [overview, netWorth] = await Promise.all([
      getFinancialOverview(session.user.id),
      getNetWorth(session.user.id),
    ]);
    return NextResponse.json({ overview, netWorth });
  } catch (error) {
    return handleApiError(error);
  }
}
