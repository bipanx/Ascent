import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/api";

type Params = { params: Promise<{ username: string }> };

export async function POST(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { username } = await params;

    const target = await prisma.profile.findUnique({ where: { username } });
    if (!target) throw new ApiError(404, "Profile not found.");
    if (target.userId === session.user.id) throw new ApiError(400, "You can't follow yourself.");

    const existing = await prisma.followEdge.findUnique({
      where: { followerId_followingId: { followerId: session.user.id, followingId: target.userId } },
    });

    if (existing) {
      await prisma.followEdge.delete({
        where: { followerId_followingId: { followerId: session.user.id, followingId: target.userId } },
      });
      return NextResponse.json({ following: false });
    }

    await prisma.followEdge.create({
      data: { followerId: session.user.id, followingId: target.userId },
    });
    return NextResponse.json({ following: true });
  } catch (error) {
    return handleApiError(error);
  }
}
