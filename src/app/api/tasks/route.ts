import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { taskInputSchema } from "@/lib/validations/tasks";
import { rateLimit } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  try {
    const session = await requireSession();
    const status = req.nextUrl.searchParams.get("status");
    const tasks = await prisma.task.findMany({
      where: { userId: session.user.id, ...(status ? { status } : {}) },
      orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }],
    });
    return NextResponse.json({ tasks });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    if (!rateLimit(`task-create:${session.user.id}`, 60, 60_000).success) {
      throw new ApiError(429, "Too many requests. Please slow down.");
    }

    const data = taskInputSchema.parse(await req.json());

    // Ownership checks on every optional link — never trust a foreign id
    // from the client without confirming it belongs to this user (spec §48).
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

    const createData: Prisma.TaskUncheckedCreateInput = { ...data, userId: session.user.id };
    const task = await prisma.task.create({ data: createData });
    return NextResponse.json({ task }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
