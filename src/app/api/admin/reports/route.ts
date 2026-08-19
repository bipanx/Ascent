import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, handleApiError } from "@/lib/api";

export async function GET() {
  try {
    await requireAdmin();
    const reports = await prisma.report.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        reporter: { include: { profile: true } },
        post: { select: { id: true, content: true, type: true } },
        comment: { select: { id: true, content: true } },
      },
    });
    return NextResponse.json({ reports });
  } catch (error) {
    return handleApiError(error);
  }
}
