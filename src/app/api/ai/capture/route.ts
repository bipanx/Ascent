import { NextRequest, NextResponse } from "next/server";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { captureRequestSchema } from "@/lib/validations/life-events";
import { AIService } from "@/lib/ai/service";

/**
 * AI Daily Capture (P6) — entry point. Decomposes one free-form paragraph
 * into several structured items and persists each as a PENDING_REVIEW
 * LifeEvent for the review screen; nothing else is written until the user
 * explicitly confirms (POST /api/ai/capture/confirm).
 */
export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    if (!rateLimit(`ai-capture:${session.user.id}`, 10, 60_000).success) {
      throw new ApiError(429, "Too many requests. Please slow down.");
    }

    const { text } = captureRequestSchema.parse(await req.json());
    const result = await AIService.captureDay(session.user.id, text);

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
