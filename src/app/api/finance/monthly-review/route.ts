import { NextResponse } from "next/server";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { getOrCreateMonthlyFinancialReview } from "@/lib/finance/monthly-review";

export async function GET() {
  try {
    const session = await requireSession();
    // Generation only happens once per user per month (cached), so this
    // mainly guards against a burst of concurrent first-loads.
    if (!rateLimit(`finance-monthly-review:${session.user.id}`, 10, 60_000).success) {
      throw new ApiError(429, "Please wait a moment before trying again.");
    }
    const review = await getOrCreateMonthlyFinancialReview(session.user.id);
    return NextResponse.json({ review });
  } catch (error) {
    return handleApiError(error);
  }
}
