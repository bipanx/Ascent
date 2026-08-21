import { NextResponse } from "next/server";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { getOrCreateDailyPlan } from "@/lib/daily-plan";

export async function GET() {
  try {
    const session = await requireSession();
    // Generation only happens once per user per day (cached in DailyPlan),
    // so this mainly guards against a burst of concurrent first-loads.
    if (!rateLimit(`ai-daily-plan:${session.user.id}`, 10, 60_000).success) {
      throw new ApiError(429, "Please wait a moment before trying again.");
    }
    const plan = await getOrCreateDailyPlan(session.user.id);
    return NextResponse.json({ plan });
  } catch (error) {
    return handleApiError(error);
  }
}
