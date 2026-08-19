import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;

    const notification = await prisma.notification.findFirst({ where: { id, userId: session.user.id } });
    if (!notification) throw new ApiError(404, "Notification not found.");

    await prisma.notification.update({ where: { id }, data: { isRead: true } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
