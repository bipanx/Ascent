import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { categoryInputSchema } from "@/lib/validations/finance";

export async function GET() {
  try {
    const session = await requireSession();
    const categories = await prisma.financialCategory.findMany({ where: { userId: session.user.id }, orderBy: { createdAt: "asc" } });
    return NextResponse.json({ categories });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    const userId = session.user.id;
    if (!rateLimit(`finance-category-create:${userId}`, 20, 60_000).success) {
      throw new ApiError(429, "Too many requests. Please slow down.");
    }
    const data = categoryInputSchema.parse(await req.json());
    const existing = await prisma.financialCategory.findFirst({ where: { userId, kind: data.kind, name: data.name } });
    if (existing) throw new ApiError(409, "A category with this name already exists.");

    const createData: Prisma.FinancialCategoryUncheckedCreateInput = { ...data, userId };
    const category = await prisma.financialCategory.create({ data: createData });
    return NextResponse.json({ category }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
