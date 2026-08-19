import { NextResponse } from "next/server";
import { requireSession, handleApiError } from "@/lib/api";
import { getOrCreateWeeklyReview } from "@/lib/weekly-review";

export async function GET() {
  try {
    const session = await requireSession();
    const review = await getOrCreateWeeklyReview(session.user.id);
    return NextResponse.json({ review });
  } catch (error) {
    return handleApiError(error);
  }
}
