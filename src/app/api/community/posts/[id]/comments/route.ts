import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { createCommentSchema } from "@/lib/validations/community";
import { rateLimit } from "@/lib/rate-limit";
import { NotificationService } from "@/lib/notifications/service";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    await requireSession();
    const { id } = await params;
    const comments = await prisma.comment.findMany({
      where: { postId: id, moderationStatus: "VISIBLE" },
      orderBy: { createdAt: "asc" },
      include: { user: { include: { profile: true } } },
    });

    return NextResponse.json({
      comments: comments.map((c) => ({
        id: c.id,
        content: c.content,
        parentId: c.parentId,
        createdAt: c.createdAt,
        author: {
          id: c.user.id,
          username: c.user.profile?.username ?? "member",
          displayName: c.user.profile?.displayName ?? "Member",
          avatarUrl: c.user.profile?.avatarUrl ?? null,
        },
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    if (!rateLimit(`comment-create:${session.user.id}`, 30, 60_000).success) {
      throw new ApiError(429, "Too many comments. Please slow down.");
    }

    const { id } = await params;
    const post = await prisma.communityPost.findUnique({ where: { id } });
    if (!post) throw new ApiError(404, "Post not found.");

    const data = createCommentSchema.parse(await req.json());
    const comment = await prisma.comment.create({
      data: { postId: id, userId: session.user.id, content: data.content, parentId: data.parentId ?? null },
      include: { user: { include: { profile: true } } },
    });

    if (post.userId !== session.user.id) {
      await NotificationService.notify(
        post.userId,
        "COMMUNITY_INTERACTION",
        "New comment on your post",
        `${comment.user.profile?.displayName ?? "Someone"} commented on what you shared.`,
        "/community"
      );
    }

    return NextResponse.json({ comment }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
