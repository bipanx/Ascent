import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { captureEditSchema, captureItemSchema } from "@/lib/validations/life-events";

type Params = { params: Promise<{ id: string }> };

async function loadOwnedPendingLifeEvent(id: string, userId: string) {
  const lifeEvent = await prisma.lifeEvent.findFirst({ where: { id, userId } });
  if (!lifeEvent) throw new ApiError(404, "Item not found.");
  if (lifeEvent.status !== "PENDING_REVIEW") throw new ApiError(409, "This item was already confirmed or dismissed.");
  return lifeEvent;
}

/**
 * Edits one still-pending capture item — both plain field corrections and
 * the "resolve an ambiguity" flow (which also switches `type`) go through
 * this same route. The MERGED result (existing metadata + patch) is
 * re-validated by captureItemSchema before saving — a client-supplied
 * patch is never trusted on its own, only the merged, re-validated shape.
 */
export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    if (!rateLimit(`ai-capture-edit:${session.user.id}`, 60, 60_000).success) {
      throw new ApiError(429, "Too many requests. Please slow down.");
    }
    const { id } = await params;
    const lifeEvent = await loadOwnedPendingLifeEvent(id, session.user.id);

    const { patch, type } = captureEditSchema.parse(await req.json());
    const merged = { ...(lifeEvent.metadata as Record<string, unknown>), ...patch, type: type ?? lifeEvent.type };
    const item = captureItemSchema.parse(merged);

    const updated = await prisma.lifeEvent.update({
      where: { id },
      data: { type: item.type, sourceText: item.sourceText, metadata: item as unknown as Prisma.InputJsonValue },
    });

    return NextResponse.json({ ...(updated.metadata as unknown as Record<string, unknown>), id: updated.id, status: updated.status });
  } catch (error) {
    return handleApiError(error);
  }
}

/** "Remove" on the review screen — dismisses a still-pending item without ever writing anything for it. */
export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    if (!rateLimit(`ai-capture-dismiss:${session.user.id}`, 60, 60_000).success) {
      throw new ApiError(429, "Too many requests. Please slow down.");
    }
    const { id } = await params;
    await loadOwnedPendingLifeEvent(id, session.user.id);

    await prisma.lifeEvent.update({ where: { id }, data: { status: "DISMISSED" } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
