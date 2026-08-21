import { NextRequest, NextResponse } from "next/server";
import { requireSession, handleApiError } from "@/lib/api";
import { completeTask } from "@/lib/tasks/complete-task";

type Params = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const result = await completeTask(session.user.id, id);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
