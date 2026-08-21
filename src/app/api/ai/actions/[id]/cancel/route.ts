import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;

    const action = await prisma.aIAction.findFirst({ where: { id, userId: session.user.id } });
    if (!action) throw new ApiError(404, "Proposed action not found.");
    if (action.status !== "PROPOSED") throw new ApiError(409, "This action was already confirmed or cancelled.");

    await prisma.aIAction.update({ where: { id }, data: { status: "CANCELLED" } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
