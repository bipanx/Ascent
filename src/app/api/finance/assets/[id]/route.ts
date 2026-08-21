import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { assetUpdateSchema } from "@/lib/validations/finance";

type Params = { params: Promise<{ id: string }> };

async function loadOwnedAsset(userId: string, id: string) {
  const asset = await prisma.asset.findFirst({ where: { id, userId } });
  if (!asset) throw new ApiError(404, "Asset not found.");
  return asset;
}

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    await loadOwnedAsset(session.user.id, id);
    const data = assetUpdateSchema.parse(await req.json());
    const updateData: Prisma.AssetUncheckedUpdateInput = { ...data };
    const asset = await prisma.asset.update({ where: { id }, data: updateData });
    return NextResponse.json({ asset });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    await loadOwnedAsset(session.user.id, id);
    await prisma.asset.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
