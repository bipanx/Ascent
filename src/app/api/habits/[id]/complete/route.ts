import { NextRequest, NextResponse } from "next/server";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { habitCompleteSchema } from "@/lib/validations/habits";
import { completeHabit } from "@/lib/habits/complete-habit";
import { rateLimit } from "@/lib/rate-limit";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    if (!rateLimit(`habit-complete:${session.user.id}`, 60, 60_000).success) {
      throw new ApiError(429, "Too many requests. Please slow down.");
    }

    const { id } = await params;
    const body = req.headers.get("content-length") === "0" ? {} : await req.json().catch(() => ({}));
    const data = habitCompleteSchema.parse(body);

    const result = await completeHabit(session.user.id, id, data);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
