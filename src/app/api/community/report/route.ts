import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError } from "@/lib/api";
import { reportSchema } from "@/lib/validations/community";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    if (!rateLimit(`report:${session.user.id}`, 20, 60_000).success) {
      return NextResponse.json({ error: "Too many reports. Please slow down." }, { status: 429 });
    }

    const data = reportSchema.parse(await req.json());
    const report = await prisma.report.create({
      data: { ...data, reporterId: session.user.id },
    });

    return NextResponse.json({ report }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
