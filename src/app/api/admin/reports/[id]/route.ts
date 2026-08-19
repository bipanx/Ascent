import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin, handleApiError, ApiError } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

const schema = z.object({ status: z.enum(["OPEN", "REVIEWED", "DISMISSED", "ACTIONED"]) });

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    await requireAdmin();
    const { id } = await params;
    const { status } = schema.parse(await req.json());

    const report = await prisma.report.findUnique({ where: { id } });
    if (!report) throw new ApiError(404, "Report not found.");

    const updated = await prisma.report.update({ where: { id }, data: { status } });

    // Actioning a report against a post/comment hides it from the feed.
    if (status === "ACTIONED") {
      if (report.postId) await prisma.communityPost.update({ where: { id: report.postId }, data: { moderationStatus: "REMOVED" } });
      if (report.commentId) await prisma.comment.update({ where: { id: report.commentId }, data: { moderationStatus: "REMOVED" } });
    }

    return NextResponse.json({ report: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
