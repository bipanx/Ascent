import { NextResponse } from "next/server";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { AIService } from "@/lib/ai/service";
import { rateLimit } from "@/lib/rate-limit";

export async function POST() {
  try {
    const session = await requireSession();
    if (!rateLimit(`ai-analyze:${session.user.id}`, 15, 60_000).success) {
      throw new ApiError(429, "Please wait a moment before trying again.");
    }
    const analysis = await AIService.analyzeProgress(session.user.id);
    return NextResponse.json({ analysis });
  } catch (error) {
    return handleApiError(error);
  }
}
