import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError } from "@/lib/api";

export async function GET() {
  try {
    const session = await requireSession();
    const challenges = await prisma.challenge.findMany({
      orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
      include: {
        _count: { select: { participants: true } },
        participants: { where: { userId: session.user.id }, select: { status: true, progress: true } },
      },
    });

    const shaped = challenges.map((c) => ({
      id: c.id,
      title: c.title,
      description: c.description,
      category: c.category,
      durationDays: c.durationDays,
      xpReward: c.xpReward,
      coinReward: c.coinReward,
      isFeatured: c.isFeatured,
      participantCount: c._count.participants,
      myParticipation: c.participants[0] ?? null,
    }));

    return NextResponse.json({ challenges: shaped });
  } catch (error) {
    return handleApiError(error);
  }
}
