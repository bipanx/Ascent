import { NextRequest, NextResponse } from "next/server";
import { requireSession, handleApiError } from "@/lib/api";
import { getCheckIn } from "@/lib/checkin";

type Params = { params: Promise<{ id: string }> };

/** Used by the coach page to show "Replying to: ..." context when arriving via a check-in's REPLY button (spec §11). */
export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const checkIn = await getCheckIn(session.user.id, id);
    return NextResponse.json({ checkIn });
  } catch (error) {
    return handleApiError(error);
  }
}
