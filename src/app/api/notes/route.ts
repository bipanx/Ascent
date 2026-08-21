import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { noteInputSchema } from "@/lib/validations/notes";
import { rateLimit } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  try {
    const session = await requireSession();
    const category = req.nextUrl.searchParams.get("category");
    const search = req.nextUrl.searchParams.get("q")?.trim();

    const notes = await prisma.note.findMany({
      where: {
        userId: session.user.id,
        ...(category && category !== "All" ? { category } : {}),
        ...(search
          ? { OR: [{ title: { contains: search } }, { content: { contains: search } }] }
          : {}),
      },
      orderBy: { updatedAt: "desc" },
    });
    return NextResponse.json({ notes });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    if (!rateLimit(`note-create:${session.user.id}`, 30, 60_000).success) {
      throw new ApiError(429, "Too many requests. Please slow down.");
    }

    const data = noteInputSchema.parse(await req.json());
    const note = await prisma.note.create({ data: { ...data, userId: session.user.id } });
    return NextResponse.json({ note }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
