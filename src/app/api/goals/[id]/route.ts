import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { goalUpdateSchema } from "@/lib/validations/goals";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const existing = await prisma.goal.findFirst({ where: { id, userId: session.user.id } });
    if (!existing) throw new ApiError(404, "Goal not found.");

    const data = goalUpdateSchema.parse(await req.json());
    const goal = await prisma.goal.update({ where: { id }, data });
    return NextResponse.json({ goal });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const existing = await prisma.goal.findFirst({ where: { id, userId: session.user.id } });
    if (!existing) throw new ApiError(404, "Goal not found.");

    await prisma.goal.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
