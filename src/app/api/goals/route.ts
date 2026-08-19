import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError } from "@/lib/api";
import { goalInputSchema } from "@/lib/validations/goals";

export async function GET() {
  try {
    const session = await requireSession();
    const goals = await prisma.goal.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "asc" },
      include: { _count: { select: { habits: true } } },
    });
    return NextResponse.json({ goals });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    const data = goalInputSchema.parse(await req.json());
    const goal = await prisma.goal.create({ data: { ...data, userId: session.user.id } });
    return NextResponse.json({ goal }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
