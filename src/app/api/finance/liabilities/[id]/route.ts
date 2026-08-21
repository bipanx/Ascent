import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { liabilityUpdateSchema } from "@/lib/validations/finance";

type Params = { params: Promise<{ id: string }> };

async function loadOwnedLiability(userId: string, id: string) {
  const liability = await prisma.liability.findFirst({ where: { id, userId } });
  if (!liability) throw new ApiError(404, "Liability not found.");
  return liability;
}

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    await loadOwnedLiability(session.user.id, id);
    const data = liabilityUpdateSchema.parse(await req.json());
    const updateData: Prisma.LiabilityUncheckedUpdateInput = { ...data };
    const liability = await prisma.liability.update({ where: { id }, data: updateData });
    return NextResponse.json({ liability });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    await loadOwnedLiability(session.user.id, id);
    await prisma.liability.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
