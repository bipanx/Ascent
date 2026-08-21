import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

/** Toggles ACTIVE ↔ PAUSED. Archiving/restoring from ARCHIVED goes through the generic PATCH { status } instead — this one is just the one-tap "Pause" action. */
export async function POST(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;

    const existing = await prisma.manifestation.findFirst({ where: { id, userId: session.user.id } });
    if (!existing) throw new ApiError(404, "Manifestation not found.");
    if (existing.status === "ARCHIVED") throw new ApiError(400, "Restore this manifestation before pausing it.");

    const manifestation = await prisma.manifestation.update({
      where: { id },
      data: { status: existing.status === "PAUSED" ? "ACTIVE" : "PAUSED" },
    });
    return NextResponse.json({ manifestation });
  } catch (error) {
    return handleApiError(error);
  }
}
