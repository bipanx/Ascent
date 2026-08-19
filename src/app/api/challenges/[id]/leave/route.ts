import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;

    const participant = await prisma.challengeParticipant.findUnique({
      where: { challengeId_userId: { challengeId: id, userId: session.user.id } },
    });
    if (!participant) throw new ApiError(404, "You haven't joined this challenge.");

    await prisma.challengeParticipant.update({
      where: { challengeId_userId: { challengeId: id, userId: session.user.id } },
      data: { status: "LEFT" },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
