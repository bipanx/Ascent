import { NextRequest, NextResponse } from "next/server";
import { prisma, jsonOrNull } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { habitInputSchema } from "@/lib/validations/habits";
import { rateLimit } from "@/lib/rate-limit";

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export async function GET(req: NextRequest) {
  try {
    const session = await requireSession();
    const status = req.nextUrl.searchParams.get("status");
    const today = startOfDay(new Date());
    const habits = await prisma.habit.findMany({
      where: { userId: session.user.id, ...(status ? { status } : {}) },
      include: { completions: { where: { date: today } } },
      orderBy: { createdAt: "asc" },
    });
    // Today's completion state is folded into each habit here (rather than
    // requiring a second request) so the list page can render the correct
    // Complete/Partial/Completed visual state and ordering without a
    // separate round trip — mirrors what getDashboardData() already does.
    const withTodayState = habits.map(({ completions, ...habit }) => ({
      ...habit,
      completedToday: completions.length > 0,
      todayCompletionStatus: (completions[0]?.status as "DONE" | "PARTIAL" | undefined) ?? null,
    }));
    return NextResponse.json({ habits: withTodayState });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    if (!rateLimit(`habit-create:${session.user.id}`, 30, 60_000).success) {
      throw new ApiError(429, "Too many requests. Please slow down.");
    }

    const data = habitInputSchema.parse(await req.json());

    if (data.goalId) {
      const goal = await prisma.goal.findFirst({ where: { id: data.goalId, userId: session.user.id } });
      if (!goal) throw new ApiError(400, "Goal not found.");
    }

    const createData: Prisma.HabitUncheckedCreateInput = {
      ...data,
      userId: session.user.id,
      frequencyConfig: jsonOrNull(data.frequencyConfig),
    };
    const habit = await prisma.habit.create({ data: createData });
    return NextResponse.json({ habit }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
