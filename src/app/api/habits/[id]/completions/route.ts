import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

/** Parses a "YYYY-MM" query param into the [start, end) range of that calendar month, defaulting to the current month. */
function parseMonth(param: string | null): { start: Date; end: Date } {
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth(); // 0-indexed

  if (param && /^\d{4}-\d{2}$/.test(param)) {
    const [y, m] = param.split("-").map(Number);
    year = y;
    month = m - 1;
  }

  return { start: new Date(year, month, 1), end: new Date(year, month + 1, 1) };
}

const HISTORY_RANGE_DAYS = [7, 30, 90, 365] as const;

/** Parses a "?days=" query param into a [start, end) range ending tomorrow (inclusive of today). */
function parseDays(param: string | null): { start: Date; end: Date } | null {
  const days = Number(param);
  if (!param || !HISTORY_RANGE_DAYS.includes(days as (typeof HISTORY_RANGE_DAYS)[number])) return null;
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(todayStart);
  end.setDate(end.getDate() + 1);
  const start = new Date(todayStart);
  start.setDate(start.getDate() - (days - 1));
  return { start, end };
}

/**
 * Powers the habit detail page's monthly calendar + notes list (`?month=`,
 * the default) and its 7/30/90/365-day history chart (`?days=`) — both read
 * off this one range query, mutually exclusive.
 */
export async function GET(req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;

    const habit = await prisma.habit.findFirst({ where: { id, userId: session.user.id } });
    if (!habit) throw new ApiError(404, "Habit not found.");

    const daysRange = parseDays(req.nextUrl.searchParams.get("days"));
    const { start, end } = daysRange ?? parseMonth(req.nextUrl.searchParams.get("month"));
    const completions = await prisma.habitCompletion.findMany({
      where: { habitId: id, userId: session.user.id, date: { gte: start, lt: end } },
      orderBy: { date: "asc" },
    });

    return NextResponse.json({ completions });
  } catch (error) {
    return handleApiError(error);
  }
}
