import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { taskUpdateSchema } from "@/lib/validations/tasks";

type Params = { params: Promise<{ id: string }> };

async function loadOwnedTask(userId: string, id: string) {
  const task = await prisma.task.findFirst({ where: { id, userId } });
  if (!task) throw new ApiError(404, "Task not found.");
  return task;
}

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const task = await loadOwnedTask(session.user.id, id);
    return NextResponse.json({ task });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    await loadOwnedTask(session.user.id, id);

    const data = taskUpdateSchema.parse(await req.json());
    // Marking a task DONE always goes through POST /api/tasks/:id/complete
    // (the transactional XP/coin entry point) — never here, so there's no
    // path to a free, un-rewarded-but-still-DONE task, or a double reward.
    if (data.status === "DONE") {
      throw new ApiError(400, "Use POST /api/tasks/:id/complete to mark a task done.");
    }

    const [goal, habit, course, challenge] = await Promise.all([
      data.goalId ? prisma.goal.findFirst({ where: { id: data.goalId, userId: session.user.id } }) : null,
      data.habitId ? prisma.habit.findFirst({ where: { id: data.habitId, userId: session.user.id } }) : null,
      data.courseId ? prisma.course.findUnique({ where: { id: data.courseId } }) : null,
      data.challengeId ? prisma.challenge.findUnique({ where: { id: data.challengeId } }) : null,
    ]);
    if (data.goalId && !goal) throw new ApiError(400, "Goal not found.");
    if (data.habitId && !habit) throw new ApiError(400, "Habit not found.");
    if (data.courseId && !course) throw new ApiError(400, "Course not found.");
    if (data.challengeId && !challenge) throw new ApiError(400, "Challenge not found.");

    // Any status change here moves a task away from DONE (which can only be
    // reached via POST .../complete, guarded above) — clear its completion
    // record so re-completing it later can't double-award XP.
    const clearingCompletion = Boolean(data.status);

    const updateData: Prisma.TaskUncheckedUpdateInput = {
      ...data,
      ...(clearingCompletion ? { completedAt: null, xpEarned: 0, coinsEarned: 0 } : {}),
    };
    const task = await prisma.task.update({ where: { id }, data: updateData });
    return NextResponse.json({ task });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    await loadOwnedTask(session.user.id, id);
    await prisma.task.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
