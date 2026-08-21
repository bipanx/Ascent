import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { manifestationInputSchema } from "@/lib/validations/manifestations";
import { rateLimit } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  try {
    const session = await requireSession();
    const status = req.nextUrl.searchParams.get("status");

    const manifestations = await prisma.manifestation.findMany({
      where: { userId: session.user.id, ...(status && status !== "All" ? { status } : {}) },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ manifestations });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    if (!rateLimit(`manifestation-create:${session.user.id}`, 30, 60_000).success) {
      throw new ApiError(429, "Too many requests. Please slow down.");
    }

    const data = manifestationInputSchema.parse(await req.json());
    const manifestation = await prisma.manifestation.create({ data: { ...data, userId: session.user.id } });
    return NextResponse.json({ manifestation }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
