import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, handleApiError } from "@/lib/api";

export async function GET() {
  try {
    await requireAdmin();
    const [userCount, postCount, openReportCount, challengeCount, courseCount, habitCompletionsToday] = await Promise.all([
      prisma.user.count(),
      prisma.communityPost.count(),
      prisma.report.count({ where: { status: "OPEN" } }),
      prisma.challenge.count(),
      prisma.course.count(),
      prisma.habitCompletion.count({ where: { date: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } } }),
    ]);

    return NextResponse.json({
      userCount,
      postCount,
      openReportCount,
      challengeCount,
      courseCount,
      habitCompletionsToday,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
