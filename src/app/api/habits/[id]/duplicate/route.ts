import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;

    const original = await prisma.habit.findFirst({ where: { id, userId: session.user.id } });
    if (!original) throw new ApiError(404, "Habit not found.");

    const habit = await prisma.habit.create({
      data: {
        userId: session.user.id,
        goalId: original.goalId,
        name: `${original.name} (copy)`,
        description: original.description,
        icon: original.icon,
        category: original.category,
        color: original.color,
        frequencyType: original.frequencyType,
        frequencyConfig: original.frequencyConfig ?? undefined,
        targetPerPeriod: original.targetPerPeriod,
        reminderTime: original.reminderTime,
        difficulty: original.difficulty,
        xpReward: original.xpReward,
        coinReward: original.coinReward,
        notes: original.notes,
      },
    });

    return NextResponse.json({ habit }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
