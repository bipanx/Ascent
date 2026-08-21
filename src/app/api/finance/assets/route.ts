import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { assetInputSchema } from "@/lib/validations/finance";

export async function GET() {
  try {
    const session = await requireSession();
    const assets = await prisma.asset.findMany({ where: { userId: session.user.id }, orderBy: { createdAt: "asc" } });
    return NextResponse.json({ assets });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    if (!rateLimit(`finance-asset-create:${session.user.id}`, 30, 60_000).success) {
      throw new ApiError(429, "Too many requests. Please slow down.");
    }
    const data = assetInputSchema.parse(await req.json());
    const createData: Prisma.AssetUncheckedCreateInput = { ...data, userId: session.user.id };
    const asset = await prisma.asset.create({ data: createData });
    return NextResponse.json({ asset }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
