import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { savingsContributionInputSchema } from "@/lib/validations/finance";
import { applyContribution } from "@/lib/finance/savings";
import { safePercent } from "@/lib/money";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const goal = await prisma.savingsGoal.findFirst({ where: { id, userId: session.user.id } });
    if (!goal) throw new ApiError(404, "Savings goal not found.");
    const contributions = await prisma.savingsContribution.findMany({ where: { savingsGoalId: id }, orderBy: { date: "desc" } });
    return NextResponse.json({ contributions });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const userId = session.user.id;
    const { id } = await params;
    if (!rateLimit(`finance-contribution-create:${userId}`, 60, 60_000).success) {
      throw new ApiError(429, "Too many requests. Please slow down.");
    }

    const data = savingsContributionInputSchema.parse(await req.json());
    const { contribution, goal } = await applyContribution(userId, id, data.amount, data.type, data.note, data.date);
    return NextResponse.json(
      { contribution, goal: { ...goal, percentComplete: safePercent(goal.currentAmount, goal.targetAmount) } },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
