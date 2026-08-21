import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { respondToCheckIn } from "@/lib/checkin";

type Params = { params: Promise<{ id: string }> };

const respondSchema = z.object({ response: z.enum(["DONE", "NOT_DONE", "REPLIED"]) });

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    if (!rateLimit(`checkin-respond:${session.user.id}`, 30, 60_000).success) {
      throw new ApiError(429, "Too many requests. Please slow down.");
    }

    const { id } = await params;
    const { response } = respondSchema.parse(await req.json());
    const result = await respondToCheckIn(session.user.id, id, response);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
