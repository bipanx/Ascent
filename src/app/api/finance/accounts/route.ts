import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { accountInputSchema } from "@/lib/validations/finance";

export async function GET() {
  try {
    const session = await requireSession();
    const accounts = await prisma.financialAccount.findMany({ where: { userId: session.user.id }, orderBy: { createdAt: "asc" } });
    return NextResponse.json({ accounts });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    if (!rateLimit(`finance-account-create:${session.user.id}`, 20, 60_000).success) {
      throw new ApiError(429, "Too many requests. Please slow down.");
    }
    const data = accountInputSchema.parse(await req.json());
    const createData: Prisma.FinancialAccountUncheckedCreateInput = { ...data, userId: session.user.id };
    const account = await prisma.financialAccount.create({ data: createData });
    return NextResponse.json({ account }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
