import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;

    const post = await prisma.communityPost.findUnique({ where: { id } });
    if (!post) throw new ApiError(404, "Post not found.");
    if (post.userId !== session.user.id && session.user.role !== "ADMIN") {
      throw new ApiError(403, "You can only delete your own posts.");
    }

    await prisma.communityPost.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
