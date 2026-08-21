import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { savingsGoalUpdateSchema } from "@/lib/validations/finance";
import { safePercent } from "@/lib/money";

type Params = { params: Promise<{ id: string }> };

async function loadOwnedGoal(userId: string, id: string) {
  const goal = await prisma.savingsGoal.findFirst({ where: { id, userId } });
  if (!goal) throw new ApiError(404, "Savings goal not found.");
  return goal;
}

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const goal = await loadOwnedGoal(session.user.id, id);
    const contributions = await prisma.savingsContribution.findMany({ where: { savingsGoalId: id }, orderBy: { date: "desc" } });
    return NextResponse.json({ goal: { ...goal, percentComplete: safePercent(goal.currentAmount, goal.targetAmount) }, contributions });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    await loadOwnedGoal(session.user.id, id);

    const data = savingsGoalUpdateSchema.parse(await req.json());
    if (data.linkedGoalId) {
      const linked = await prisma.goal.findFirst({ where: { id: data.linkedGoalId, userId: session.user.id } });
      if (!linked) throw new ApiError(400, "Linked goal not found.");
    }

    const updateData: Prisma.SavingsGoalUncheckedUpdateInput = { ...data };
    const goal = await prisma.savingsGoal.update({ where: { id }, data: updateData });
    return NextResponse.json({ goal });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    await loadOwnedGoal(session.user.id, id);
    await prisma.savingsGoal.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
