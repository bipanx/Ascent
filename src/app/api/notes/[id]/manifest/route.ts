import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { suggestManifestation } from "@/lib/manifestations/suggest";

type Params = { params: Promise<{ id: string }> };

/**
 * "Turn into manifestation" (spec §23) — reads the user's own note and
 * returns a suggested affirmation. Never creates anything itself: the
 * client pre-fills the manifestation create form with this text and the
 * user still has to review/edit and press Save, same as any other
 * AI-assisted create in this app (spec §24 — never auto-save).
 */
export async function POST(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;

    const note = await prisma.note.findFirst({ where: { id, userId: session.user.id } });
    if (!note) throw new ApiError(404, "Note not found.");

    return NextResponse.json({ suggestion: suggestManifestation(note.content) });
  } catch (error) {
    return handleApiError(error);
  }
}
