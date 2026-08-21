"use client";

import { useMemo } from "react";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { isHabitDueToday } from "@/lib/habits/due-today";
import type { Habit } from "@/hooks/use-habits";
import type { HabitCompletion } from "@/hooks/use-habit-completions";

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

const ROLLING_WINDOW_DAYS = 7;

/**
 * Spec §13: a rolling completion-rate line over the selected history range
 * (7/30/90/365 days). DONE counts as 1, PARTIAL as 0.5, a missed due-day as
 * 0 — averaged over the trailing 7 calendar days' *due* days, so a habit
 * that isn't due every day doesn't get diluted by non-due days in the
 * window. Styled identically to the Progress page's CompletionTrendChart
 * for visual consistency across the app.
 */
export function HabitHistoryChart({ habit, completions, days }: { habit: Habit; completions: HabitCompletion[]; days: number }) {
  const data = useMemo(() => {
    const today = startOfDay(new Date());
    const habitStart = startOfDay(new Date(habit.startDate));
    const rangeStart = new Date(today);
    rangeStart.setDate(rangeStart.getDate() - (days - 1));

    // Value per calendar day: null = not due that day (excluded from the
    // rolling average), otherwise 1 (done), 0.5 (partial), or 0 (missed).
    const dayValues: { date: Date; value: number | null }[] = [];
    for (let d = new Date(rangeStart); d <= today; d.setDate(d.getDate() + 1)) {
      const date = new Date(d);
      if (date < habitStart || !isHabitDueToday(habit, date)) {
        dayValues.push({ date, value: null });
        continue;
      }
      const completion = completions.find((c) => sameDay(new Date(c.date), date));
      dayValues.push({ date, value: completion ? (completion.status === "PARTIAL" ? 0.5 : 1) : 0 });
    }

    return dayValues.map((day, i) => {
      const windowStart = Math.max(0, i - (ROLLING_WINDOW_DAYS - 1));
      const window = dayValues.slice(windowStart, i + 1).filter((d) => d.value !== null);
      const percent = window.length
        ? Math.round((window.reduce((sum, d) => sum + (d.value ?? 0), 0) / window.length) * 100)
        : 0;
      return { date: day.date.toISOString(), percent };
    });
  }, [habit, completions, days]);

  const formatted = data.map((d) => ({
    ...d,
    label: new Date(d.date).toLocaleDateString(undefined, days > 90 ? { month: "short", year: "2-digit" } : { month: "short", day: "numeric" }),
  }));

  return (
    <ResponsiveContainer width="100%" height={200}>
      <AreaChart data={formatted} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
        <defs>
          <linearGradient id="habitHistoryFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.35} />
            <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
          axisLine={false}
          tickLine={false}
          interval={Math.ceil(data.length / 6)}
        />
        <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} width={32} />
        <Tooltip
          contentStyle={{
            background: "var(--popover)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            fontSize: 12,
            color: "var(--popover-foreground)",
          }}
          formatter={(value) => [`${value}%`, "Completion"]}
        />
        <Area type="monotone" dataKey="percent" stroke="var(--chart-1)" strokeWidth={2} fill="url(#habitHistoryFill)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}
