import { NextRequest, NextResponse } from "next/server";
import { requireSession, handleApiError } from "@/lib/api";
import { getFinancialReport } from "@/lib/finance/reports";
import { REPORT_PERIODS } from "@/lib/finance/period";
import { z } from "zod";

const querySchema = z.object({
  period: z.enum(REPORT_PERIODS).default("THIS_MONTH"),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const session = await requireSession();
    const { period, from, to } = querySchema.parse(Object.fromEntries(req.nextUrl.searchParams.entries()));
    const report = await getFinancialReport(session.user.id, period, new Date(), from, to);
    return NextResponse.json({ report });
  } catch (error) {
    return handleApiError(error);
  }
}
