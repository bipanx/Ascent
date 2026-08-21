import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { budgetUpdateSchema } from "@/lib/validations/finance";
import { getBudgetStatus } from "@/lib/finance/budget";

type Params = { params: Promise<{ id: string }> };

async function loadOwnedBudget(userId: string, id: string) {
  const budget = await prisma.budget.findFirst({ where: { id, userId } });
  if (!budget) throw new ApiError(404, "Budget not found.");
  return budget;
}

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    await loadOwnedBudget(session.user.id, id);
    const status = await getBudgetStatus(session.user.id, id);
    return NextResponse.json({ budget: status });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    await loadOwnedBudget(session.user.id, id);

    const data = budgetUpdateSchema.parse(await req.json());
    const updateData: Prisma.BudgetUncheckedUpdateInput = { ...data };
    const budget = await prisma.budget.update({ where: { id }, data: updateData });
    return NextResponse.json({ budget });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    await loadOwnedBudget(session.user.id, id);
    await prisma.budget.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
