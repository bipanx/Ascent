import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { budgetInputSchema } from "@/lib/validations/finance";
import { getAllBudgetStatuses } from "@/lib/finance/budget";

export async function GET() {
  try {
    const session = await requireSession();
    const budgets = await getAllBudgetStatuses(session.user.id);
    return NextResponse.json({ budgets });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    const userId = session.user.id;
    if (!rateLimit(`finance-budget-create:${userId}`, 30, 60_000).success) {
      throw new ApiError(429, "Too many requests. Please slow down.");
    }

    const data = budgetInputSchema.parse(await req.json());
    const existing = await prisma.budget.findFirst({ where: { userId, category: data.category, period: data.period } });
    if (existing) throw new ApiError(409, "A budget for this category and period already exists.");

    const createData: Prisma.BudgetUncheckedCreateInput = { ...data, userId };
    const budget = await prisma.budget.create({ data: createData });
    return NextResponse.json({ budget }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
