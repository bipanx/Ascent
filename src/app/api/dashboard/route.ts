import { NextResponse } from "next/server";
import { requireSession, handleApiError } from "@/lib/api";
import { getDashboardData } from "@/lib/dashboard";

export async function GET() {
  try {
    const session = await requireSession();
    const data = await getDashboardData(session.user.id);
    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error);
  }
}
