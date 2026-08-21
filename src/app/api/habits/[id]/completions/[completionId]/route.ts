import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/api";

type Params = { params: Promise<{ id: string; completionId: string }> };

// Same 500-char cap as habitCompleteSchema's `note` — this just edits that same field after the fact.
const noteSchema = z.object({ note: z.string().trim().max(500).nullable() });

/** Add/edit/clear the reflection note on a specific day's completion — the habit detail page's Notes panel. */
export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id, completionId } = await params;
    const { note } = noteSchema.parse(await req.json());

    const completion = await prisma.habitCompletion.findFirst({
      where: { id: completionId, habitId: id, userId: session.user.id },
    });
    if (!completion) throw new ApiError(404, "Completion not found.");

    const updated = await prisma.habitCompletion.update({
      where: { id: completionId },
      data: { note: note || null },
    });

    return NextResponse.json({ completion: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
