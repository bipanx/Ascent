import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { XP_RULES } from "@/lib/gamification";
import { NotificationService } from "@/lib/notifications/service";

type Params = { params: Promise<{ id: string }> };

/** Toggles "support" (the encouragement primitive — spec §11/§12, deliberately not a vanity "like" counter). */
export async function POST(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;

    const post = await prisma.communityPost.findUnique({ where: { id } });
    if (!post) throw new ApiError(404, "Post not found.");

    const existing = await prisma.support.findUnique({
      where: { postId_userId: { postId: id, userId: session.user.id } },
    });

    if (existing) {
      await prisma.support.delete({ where: { postId_userId: { postId: id, userId: session.user.id } } });
      return NextResponse.json({ supported: false });
    }

    await prisma.support.create({ data: { postId: id, userId: session.user.id } });

    if (post.userId !== session.user.id) {
      await prisma.xPTransaction.create({
        data: {
          userId: session.user.id,
          amount: XP_RULES.COMMUNITY_SUPPORT_GIVEN.xp,
          reason: "Supported someone's progress",
          sourceType: "COMMUNITY",
          sourceId: id,
        },
      });
      await prisma.profile.update({
        where: { userId: session.user.id },
        data: { xp: { increment: XP_RULES.COMMUNITY_SUPPORT_GIVEN.xp } },
      });
      await NotificationService.notify(
        post.userId,
        "COMMUNITY_INTERACTION",
        "Someone supported your post",
        "A community member just supported what you shared.",
        "/community"
      );
    }

    return NextResponse.json({ supported: true });
  } catch (error) {
    return handleApiError(error);
  }
}
