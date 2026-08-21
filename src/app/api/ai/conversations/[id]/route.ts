import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;

    const conversation = await prisma.aIConversation.findFirst({
      where: { id, userId: session.user.id },
      include: { messages: { orderBy: { createdAt: "asc" } } },
    });
    if (!conversation) throw new ApiError(404, "Conversation not found.");

    // Any action(s) still awaiting the user's Create/Change/Cancel decision
    // (spec §13) — surfaced so re-opening or reloading this conversation
    // doesn't lose an outstanding proposal.
    const pendingActions = await prisma.aIAction.findMany({
      where: { conversationId: id, userId: session.user.id, status: "PROPOSED" },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({ conversation, pendingActions });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;

    const conversation = await prisma.aIConversation.findFirst({ where: { id, userId: session.user.id } });
    if (!conversation) throw new ApiError(404, "Conversation not found.");

    await prisma.aIConversation.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
