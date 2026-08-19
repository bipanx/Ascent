import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { XP_RULES, getLevelForXP, didLevelUp } from "@/lib/gamification";
import { NotificationService } from "@/lib/notifications/service";

type Params = { params: Promise<{ id: string; lessonId: string }> };

export async function POST(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id: courseId, lessonId } = await params;

    const result = await prisma.$transaction(async (tx) => {
      const lesson = await tx.courseLesson.findFirst({
        where: { id: lessonId, module: { courseId } },
        include: { module: { include: { course: { include: { modules: { include: { lessons: true } } } } } } },
      });
      if (!lesson) throw new ApiError(404, "Lesson not found.");

      const already = await tx.lessonCompletion.findUnique({
        where: { userId_lessonId: { userId: session.user.id, lessonId } },
      });
      if (already) throw new ApiError(409, "Lesson already completed.");

      const xpEarned = lesson.xpReward || XP_RULES.DEFAULT_LESSON_COMPLETION.xp;
      const coinsEarned = XP_RULES.DEFAULT_LESSON_COMPLETION.coins;

      await tx.lessonCompletion.create({ data: { userId: session.user.id, lessonId, xpEarned } });

      const allLessons = lesson.module.course.modules.flatMap((m) => m.lessons);
      const completedCount = await tx.lessonCompletion.count({
        where: { userId: session.user.id, lesson: { module: { courseId } } },
      });
      const progressPercent = Math.min(100, Math.round((completedCount / allLessons.length) * 100));
      const isCourseComplete = completedCount >= allLessons.length;

      let bonusXp = 0;
      let bonusCoins = 0;
      if (isCourseComplete) {
        bonusXp = XP_RULES.COURSE_COMPLETION_BONUS.xp;
        bonusCoins = XP_RULES.COURSE_COMPLETION_BONUS.coins;
      }

      await tx.courseProgress.upsert({
        where: { userId_courseId: { userId: session.user.id, courseId } },
        create: {
          userId: session.user.id,
          courseId,
          progressPercent,
          status: isCourseComplete ? "COMPLETED" : "IN_PROGRESS",
          completedAt: isCourseComplete ? new Date() : null,
        },
        update: {
          progressPercent,
          status: isCourseComplete ? "COMPLETED" : "IN_PROGRESS",
          completedAt: isCourseComplete ? new Date() : null,
        },
      });

      const totalXp = xpEarned + bonusXp;
      const totalCoins = coinsEarned + bonusCoins;

      await tx.xPTransaction.create({
        data: { userId: session.user.id, amount: totalXp, reason: `Completed lesson: ${lesson.title}`, sourceType: "COURSE", sourceId: lessonId },
      });
      await tx.coinTransaction.create({
        data: { userId: session.user.id, amount: totalCoins, reason: `Completed lesson: ${lesson.title}`, sourceType: "COURSE", sourceId: lessonId },
      });

      const profile = await tx.profile.findUniqueOrThrow({ where: { userId: session.user.id } });
      const newXP = profile.xp + totalXp;
      const leveledUp = didLevelUp(profile.xp, newXP);
      await tx.profile.update({
        where: { userId: session.user.id },
        data: { xp: newXP, coins: profile.coins + totalCoins, level: getLevelForXP(newXP).level },
      });

      return {
        xpEarned: totalXp,
        coinsEarned: totalCoins,
        progressPercent,
        isCourseComplete,
        leveledUp,
        newLevel: getLevelForXP(newXP).level,
        lessonType: lesson.type,
        courseTitle: lesson.module.course.title,
      };
    });

    if (result.isCourseComplete) {
      await NotificationService.notify(
        session.user.id,
        "ACHIEVEMENT",
        `Course complete: ${result.courseTitle}`,
        "Great work finishing every lesson.",
        "/courses"
      );
    }

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
