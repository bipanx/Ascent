import { NextRequest, NextResponse } from "next/server";
import { prisma, jsonOrNull } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { habitInputSchema } from "@/lib/validations/habits";
import { rateLimit } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  try {
    const session = await requireSession();
    const status = req.nextUrl.searchParams.get("status");
    const habits = await prisma.habit.findMany({
      where: { userId: session.user.id, ...(status ? { status } : {}) },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json({ habits });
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
