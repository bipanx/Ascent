import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { createPostSchema } from "@/lib/validations/community";
import { rateLimit } from "@/lib/rate-limit";
import { jsonOrNull } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

const postInclude = {
  user: { include: { profile: true } },
  _count: { select: { comments: true, supports: true } },
} satisfies Prisma.CommunityPostInclude;

async function blockedUserIds(userId: string) {
  const blocks = await prisma.block.findMany({
    where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
    select: { blockerId: true, blockedId: true },
  });
  const ids = new Set<string>();
  for (const b of blocks) {
    ids.add(b.blockerId === userId ? b.blockedId : b.blockerId);
  }
  return [...ids];
}

export async function GET(req: NextRequest) {
  try {
    const session = await requireSession();
    const type = req.nextUrl.searchParams.get("type");
    const cursor = req.nextUrl.searchParams.get("cursor");
    const excluded = await blockedUserIds(session.user.id);

    const posts = await prisma.communityPost.findMany({
      where: {
        moderationStatus: "VISIBLE",
        visibility: "PUBLIC",
        userId: { notIn: excluded },
        ...(type ? { type } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 20,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      include: postInclude,
    });

    const supported = await prisma.support.findMany({
      where: { userId: session.user.id, postId: { in: posts.map((p) => p.id) } },
      select: { postId: true },
    });
    const supportedSet = new Set(supported.map((s) => s.postId));

    return NextResponse.json({
      posts: posts.map((p) => ({
        id: p.id,
        type: p.type,
        content: p.content,
        metadata: p.metadata,
        createdAt: p.createdAt,
        commentCount: p._count.comments,
        supportCount: p._count.supports,
        supportedByMe: supportedSet.has(p.id),
        author: {
          id: p.user.id,
          username: p.user.profile?.username ?? "member",
          displayName: p.user.profile?.displayName ?? "Member",
          avatarUrl: p.user.profile?.avatarUrl ?? null,
          level: p.user.profile?.level ?? 1,
        },
      })),
      nextCursor: posts.length === 20 ? posts[posts.length - 1].id : null,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    if (!rateLimit(`post-create:${session.user.id}`, 15, 60_000).success) {
      throw new ApiError(429, "Too many posts. Please slow down.");
    }

    const data = createPostSchema.parse(await req.json());
    const post = await prisma.communityPost.create({
      data: {
        userId: session.user.id,
        type: data.type,
        content: data.content,
        visibility: data.visibility,
        metadata: jsonOrNull(data.metadata),
      },
      include: postInclude,
    });

    return NextResponse.json({ post }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
