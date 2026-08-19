import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;

    const course = await prisma.course.findUnique({ where: { id } });
    if (!course) throw new ApiError(404, "Course not found.");

    const progress = await prisma.courseProgress.upsert({
      where: { userId_courseId: { userId: session.user.id, courseId: id } },
      create: { userId: session.user.id, courseId: id },
      update: {},
    });

    return NextResponse.json({ progress });
  } catch (error) {
    return handleApiError(error);
  }
}
