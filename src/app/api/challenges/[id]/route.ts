import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;

    const challenge = await prisma.challenge.findUnique({ where: { id } });
    if (!challenge) throw new ApiError(404, "Challenge not found.");

    const leaderboard = await prisma.challengeParticipant.findMany({
      where: { challengeId: id },
      orderBy: [{ progress: "desc" }, { joinedAt: "asc" }],
      take: 25,
      include: { user: { include: { profile: true } } },
    });

    const myParticipation = await prisma.challengeParticipant.findUnique({
      where: { challengeId_userId: { challengeId: id, userId: session.user.id } },
    });

    return NextResponse.json({
      challenge,
      myParticipation,
      leaderboard: leaderboard.map((p, index) => ({
        rank: index + 1,
        userId: p.userId,
        username: p.user.profile?.username ?? "member",
        displayName: p.user.profile?.displayName ?? "Member",
        avatarUrl: p.user.profile?.avatarUrl ?? null,
        progress: p.progress,
        daysCompleted: p.daysCompleted,
        status: p.status,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
