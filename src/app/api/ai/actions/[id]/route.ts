import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { actionUpdateSchema, proposedActionSchema } from "@/lib/validations/ai-actions";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const action = await prisma.aIAction.findFirst({ where: { id, userId: session.user.id } });
    if (!action) throw new ApiError(404, "Proposed action not found.");
    return NextResponse.json({ action });
  } catch (error) {
    return handleApiError(error);
  }
}

/** The "CHANGE" flow (spec §13) — edit the proposed fields before confirming. */
export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;

    const existing = await prisma.aIAction.findFirst({ where: { id, userId: session.user.id } });
    if (!existing) throw new ApiError(404, "Proposed action not found.");
    if (existing.status !== "PROPOSED") throw new ApiError(409, "This action was already confirmed or cancelled.");

    const { payload: patch } = actionUpdateSchema.parse(await req.json());
    const merged = { ...(existing.payload as Record<string, unknown>), ...patch, actionType: existing.actionType };
    const validated = proposedActionSchema.parse(merged);

    const action = await prisma.aIAction.update({
      where: { id },
      data: { payload: validated as unknown as Prisma.InputJsonValue },
    });
    return NextResponse.json({ action });
  } catch (error) {
    return handleApiError(error);
  }
}
