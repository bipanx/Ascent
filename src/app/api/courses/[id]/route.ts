import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;

    const course = await prisma.course.findUnique({
      where: { id },
      include: { modules: { orderBy: { order: "asc" }, include: { lessons: { orderBy: { order: "asc" } } } } },
    });
    if (!course) throw new ApiError(404, "Course not found.");

    const [progress, completions] = await Promise.all([
      prisma.courseProgress.findUnique({ where: { userId_courseId: { userId: session.user.id, courseId: id } } }),
      prisma.lessonCompletion.findMany({
        where: { userId: session.user.id, lesson: { module: { courseId: id } } },
        select: { lessonId: true },
      }),
    ]);

    return NextResponse.json({
      course,
      myProgress: progress,
      completedLessonIds: completions.map((c) => c.lessonId),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
