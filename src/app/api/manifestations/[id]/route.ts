import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { manifestationUpdateSchema } from "@/lib/validations/manifestations";

type Params = { params: Promise<{ id: string }> };

async function loadOwnedManifestation(userId: string, id: string) {
  const manifestation = await prisma.manifestation.findFirst({ where: { id, userId } });
  if (!manifestation) throw new ApiError(404, "Manifestation not found.");
  return manifestation;
}

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const manifestation = await loadOwnedManifestation(session.user.id, id);
    return NextResponse.json({ manifestation });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    await loadOwnedManifestation(session.user.id, id);

    const data = manifestationUpdateSchema.parse(await req.json());
    const manifestation = await prisma.manifestation.update({ where: { id }, data });
    return NextResponse.json({ manifestation });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    await loadOwnedManifestation(session.user.id, id);
    await prisma.manifestation.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
