import { NextRequest, NextResponse } from "next/server";
import { prisma, jsonOrNull } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { habitUpdateSchema } from "@/lib/validations/habits";

type Params = { params: Promise<{ id: string }> };

async function loadOwnedHabit(userId: string, id: string) {
  const habit = await prisma.habit.findFirst({ where: { id, userId } });
  if (!habit) throw new ApiError(404, "Habit not found.");
  return habit;
}

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const habit = await loadOwnedHabit(session.user.id, id);
    return NextResponse.json({ habit });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    await loadOwnedHabit(session.user.id, id);

    const data = habitUpdateSchema.parse(await req.json());
    if (data.goalId) {
      const goal = await prisma.goal.findFirst({ where: { id: data.goalId, userId: session.user.id } });
      if (!goal) throw new ApiError(400, "Goal not found.");
    }

    const updateData: Prisma.HabitUncheckedUpdateInput = {
      ...data,
      frequencyConfig: jsonOrNull(data.frequencyConfig),
    };
    const habit = await prisma.habit.update({ where: { id }, data: updateData });
    return NextResponse.json({ habit });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    await loadOwnedHabit(session.user.id, id);
    await prisma.habit.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
