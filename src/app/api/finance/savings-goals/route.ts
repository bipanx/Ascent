import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { savingsGoalInputSchema } from "@/lib/validations/finance";
import { safePercent } from "@/lib/money";

export async function GET() {
  try {
    const session = await requireSession();
    const goals = await prisma.savingsGoal.findMany({ where: { userId: session.user.id }, orderBy: { createdAt: "asc" } });
    return NextResponse.json({ goals: goals.map((g) => ({ ...g, percentComplete: safePercent(g.currentAmount, g.targetAmount) })) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    const userId = session.user.id;
    if (!rateLimit(`finance-savings-goal-create:${userId}`, 30, 60_000).success) {
      throw new ApiError(429, "Too many requests. Please slow down.");
    }

    const data = savingsGoalInputSchema.parse(await req.json());
    if (data.linkedGoalId) {
      const goal = await prisma.goal.findFirst({ where: { id: data.linkedGoalId, userId } });
      if (!goal) throw new ApiError(400, "Linked goal not found.");
    }

    const createData: Prisma.SavingsGoalUncheckedCreateInput = { ...data, userId };
    const goal = await prisma.savingsGoal.create({ data: createData });
    return NextResponse.json({ goal }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
