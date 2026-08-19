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
    if (target.userId === session.user.id) throw new ApiError(400, "You can't block yourself.");

    const existing = await prisma.block.findUnique({
      where: { blockerId_blockedId: { blockerId: session.user.id, blockedId: target.userId } },
    });

    if (existing) {
      await prisma.block.delete({
        where: { blockerId_blockedId: { blockerId: session.user.id, blockedId: target.userId } },
      });
      return NextResponse.json({ blocked: false });
    }

    await prisma.$transaction([
      prisma.block.create({ data: { blockerId: session.user.id, blockedId: target.userId } }),
      // Blocking severs any existing follow relationship in both directions.
      prisma.followEdge.deleteMany({
        where: {
          OR: [
            { followerId: session.user.id, followingId: target.userId },
            { followerId: target.userId, followingId: session.user.id },
          ],
        },
      }),
    ]);

    return NextResponse.json({ blocked: true });
  } catch (error) {
    return handleApiError(error);
  }
}
