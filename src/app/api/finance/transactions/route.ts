import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { transactionInputSchema, transactionFiltersSchema } from "@/lib/validations/finance";
import { toMinor } from "@/lib/money";
import { checkBudgetThresholds } from "@/lib/finance/budget";

export async function GET(req: NextRequest) {
  try {
    const session = await requireSession();
    const raw = Object.fromEntries(req.nextUrl.searchParams.entries());
    const filters = transactionFiltersSchema.parse(raw);

    const where: Prisma.FinancialTransactionWhereInput = {
      userId: session.user.id,
      ...(filters.type ? { type: filters.type } : {}),
      ...(filters.category ? { category: filters.category } : {}),
      ...(filters.from || filters.to ? { date: { gte: filters.from, lte: filters.to } } : {}),
      ...(filters.minAmount !== undefined || filters.maxAmount !== undefined
        ? { amount: { gte: filters.minAmount !== undefined ? toMinor(filters.minAmount) : undefined, lte: filters.maxAmount !== undefined ? toMinor(filters.maxAmount) : undefined } }
        : {}),
      ...(filters.search
        ? { OR: [{ description: { contains: filters.search } }, { notes: { contains: filters.search } }, { category: { contains: filters.search } }] }
        : {}),
    };

    const transactions = await prisma.financialTransaction.findMany({
      where,
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 200,
    });
    return NextResponse.json({ transactions });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    const userId = session.user.id;
    if (!rateLimit(`finance-transaction-create:${userId}`, 60, 60_000).success) {
      throw new ApiError(429, "Too many requests. Please slow down.");
    }

    const data = transactionInputSchema.parse(await req.json());

    if (data.accountId) {
      const account = await prisma.financialAccount.findFirst({ where: { id: data.accountId, userId } });
      if (!account) throw new ApiError(400, "Account not found.");
    }
    if (data.categoryId) {
      const category = await prisma.financialCategory.findFirst({ where: { id: data.categoryId, userId } });
      if (!category) throw new ApiError(400, "Category not found.");
    }

    const createData: Prisma.FinancialTransactionUncheckedCreateInput = { ...data, userId };
    const transaction = await prisma.financialTransaction.create({ data: createData });

    // Neutral-language budget alerts fire synchronously right after an
    // expense lands (money spec §10) — never blocks the response on failure.
    if (transaction.type === "EXPENSE") {
      await checkBudgetThresholds(userId, transaction.category).catch((err) => console.error("budget threshold check failed", err));
    }

    return NextResponse.json({ transaction }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
