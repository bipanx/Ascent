import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { liabilityInputSchema } from "@/lib/validations/finance";

export async function GET() {
  try {
    const session = await requireSession();
    const liabilities = await prisma.liability.findMany({ where: { userId: session.user.id }, orderBy: { createdAt: "asc" } });
    return NextResponse.json({ liabilities });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    if (!rateLimit(`finance-liability-create:${session.user.id}`, 30, 60_000).success) {
      throw new ApiError(429, "Too many requests. Please slow down.");
    }
    const data = liabilityInputSchema.parse(await req.json());
    const createData: Prisma.LiabilityUncheckedCreateInput = { ...data, userId: session.user.id };
    const liability = await prisma.liability.create({ data: createData });
    return NextResponse.json({ liability }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
