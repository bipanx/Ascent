import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { NotificationService } from "@/lib/notifications/service";

type Params = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;

    const challenge = await prisma.challenge.findUnique({ where: { id } });
    if (!challenge) throw new ApiError(404, "Challenge not found.");

    const participant = await prisma.challengeParticipant.upsert({
      where: { challengeId_userId: { challengeId: id, userId: session.user.id } },
      create: { challengeId: id, userId: session.user.id },
      update: { status: "ACTIVE" },
    });

    await NotificationService.notify(
      session.user.id,
      "CHALLENGE_REMINDER",
      `You joined "${challenge.title}"`,
      `Day 1 starts now — check in daily to keep your progress moving.`,
      "/challenges"
    );

    return NextResponse.json({ participant });
  } catch (error) {
    return handleApiError(error);
  }
}
