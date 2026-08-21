import { getWeekStart } from "@/lib/weekly-review";
import { REPORT_PERIODS, type ReportPeriod } from "@/lib/validations/finance";

export { REPORT_PERIODS, type ReportPeriod };

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export function endOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
}

export function startOfLastMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth() - 1, 1);
}

export function endOfLastMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 0, 23, 59, 59, 999);
}

export function startOfYear(d: Date): Date {
  return new Date(d.getFullYear(), 0, 1);
}

/** Resolves a Reports page period selector (money spec §21) into a concrete date range. */
export function resolveReportPeriod(period: ReportPeriod, now: Date, from?: Date, to?: Date): { start: Date; end: Date } {
  switch (period) {
    case "THIS_WEEK": {
      const start = getWeekStart(now);
      const end = new Date(start);
      end.setDate(end.getDate() + 7);
      return { start, end };
    }
    case "LAST_MONTH":
      return { start: startOfLastMonth(now), end: new Date(endOfLastMonth(now).getTime() + 1) };
    case "THIS_YEAR":
      return { start: startOfYear(now), end: new Date(now.getFullYear() + 1, 0, 1) };
    case "CUSTOM":
      return { start: from ?? startOfMonth(now), end: to ?? new Date(endOfMonth(now).getTime() + 1) };
    case "THIS_MONTH":
    default:
      return { start: startOfMonth(now), end: new Date(endOfMonth(now).getTime() + 1) };
  }
}

/**
 * Resolves a Budget's active window (money spec §9). MONTHLY/WEEKLY are
 * always "the current one" — reuses the same Monday-start convention as
 * WeeklyReview (src/lib/weekly-review.ts's getWeekStart) so "this week"
 * means the same thing everywhere in the app. CUSTOM uses the budget's own
 * stored start/end.
 */
export function getPeriodRange(
  period: string,
  now: Date,
  startDate?: Date | null,
  endDate?: Date | null
): { start: Date; end: Date } {
  if (period === "WEEKLY") {
    const start = getWeekStart(now);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    return { start, end };
  }
  if (period === "CUSTOM" && startDate) {
    return { start: startDate, end: endDate ?? new Date(now.getFullYear() + 10, 0, 1) };
  }
  return { start: startOfMonth(now), end: new Date(endOfMonth(now).getTime() + 1) };
}
