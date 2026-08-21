import { NextRequest, NextResponse } from "next/server";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { chatSchema } from "@/lib/validations/ai";
import { AIService } from "@/lib/ai/service";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    if (!rateLimit(`ai-chat:${session.user.id}`, 20, 60_000).success) {
      throw new ApiError(429, "You're sending messages too quickly. Please wait a moment.");
    }

    const { conversationId, message, checkInId, attachment } = chatSchema.parse(await req.json());
    const result = await AIService.chat(session.user.id, conversationId ?? null, message, checkInId, attachment);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
