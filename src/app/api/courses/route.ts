import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError } from "@/lib/api";

export async function GET() {
  try {
    const session = await requireSession();
    const courses = await prisma.course.findMany({
      orderBy: { createdAt: "asc" },
      include: {
        _count: { select: { modules: true } },
        progress: { where: { userId: session.user.id } },
      },
    });

    return NextResponse.json({
      courses: courses.map((c) => ({
        id: c.id,
        title: c.title,
        description: c.description,
        category: c.category,
        level: c.level,
        coverColor: c.coverColor,
        isPremium: c.isPremium,
        xpReward: c.xpReward,
        moduleCount: c._count.modules,
        myProgress: c.progress[0] ?? null,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
