import { NextRequest, NextResponse } from "next/server";
import { requireSession, handleApiError } from "@/lib/api";
import { markTaskNotDone } from "@/lib/tasks/complete-task";

type Params = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    await markTaskNotDone(session.user.id, id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
