import { NextRequest, NextResponse } from "next/server";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { habitPlanSchema } from "@/lib/validations/ai";
import { AIService } from "@/lib/ai/service";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    if (!rateLimit(`ai-plan:${session.user.id}`, 10, 60_000).success) {
      throw new ApiError(429, "Please wait a moment before trying again.");
    }
    const { goalDescription } = habitPlanSchema.parse(await req.json());
    const plan = await AIService.generateHabitPlan(session.user.id, goalDescription);
    return NextResponse.json({ plan });
  } catch (error) {
    return handleApiError(error);
  }
}
