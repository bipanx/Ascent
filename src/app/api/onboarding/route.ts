import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError } from "@/lib/api";
import { onboardingSchema, TIME_COMMITMENT_LABELS } from "@/lib/validations/onboarding";
import { DIFFICULTY_BASE_REWARD, type Difficulty } from "@/lib/gamification";

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    const data = onboardingSchema.parse(await req.json());

    const goal = await prisma.goal.create({
      data: {
        userId: session.user.id,
        title: data.mainGoal,
        category: data.focusAreas[0],
        description: [
          `Time available: ${TIME_COMMITMENT_LABELS[data.timeCommitment]}.`,
          data.obstacles ? `Usually gets in the way: ${data.obstacles}.` : null,
        ]
          .filter(Boolean)
          .join(" "),
      },
    });

    const habits = await prisma.$transaction(
      data.habits.map((h) => {
        const base = DIFFICULTY_BASE_REWARD[h.difficulty as Difficulty];
        return prisma.habit.create({
          data: {
            userId: session.user.id,
            goalId: goal.id,
            name: h.name,
            category: h.category,
            icon: h.icon,
            frequencyType: h.frequencyType,
            difficulty: h.difficulty,
            xpReward: base.xp,
            coinReward: base.coins,
          },
        });
      })
    );

    await prisma.userSettings.upsert({
      where: { userId: session.user.id },
      create: { userId: session.user.id, onboardingCompletedAt: new Date() },
      update: { onboardingCompletedAt: new Date() },
    });

    return NextResponse.json({ goal, habits }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
