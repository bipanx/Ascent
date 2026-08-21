import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

/** Toggles favorite state — a single tap in the bottom action bar, not an edit form field. */
export async function POST(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;

    const existing = await prisma.manifestation.findFirst({ where: { id, userId: session.user.id } });
    if (!existing) throw new ApiError(404, "Manifestation not found.");

    const manifestation = await prisma.manifestation.update({
      where: { id },
      data: { isFavorite: !existing.isFavorite },
    });
    return NextResponse.json({ manifestation });
  } catch (error) {
    return handleApiError(error);
  }
}
