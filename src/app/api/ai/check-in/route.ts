import { NextResponse } from "next/server";
import { requireSession, handleApiError } from "@/lib/api";
import { getNextCheckIn, hasImportantTask } from "@/lib/checkin";

export async function GET() {
  try {
    const session = await requireSession();
    const [checkIn, importantTask] = await Promise.all([
      getNextCheckIn(session.user.id),
      hasImportantTask(session.user.id),
    ]);
    return NextResponse.json({ checkIn, hasImportantTask: importantTask });
  } catch (error) {
    return handleApiError(error);
  }
}
