"use client";

import { Card, CardContent } from "@/components/ui/card";
import { DynamicIcon } from "@/components/dynamic-icon";
import { isHabitDueToday } from "@/lib/habits/due-today";
import { cn } from "@/lib/utils";
import type { Habit } from "@/hooks/use-habits";
import type { HabitCompletion } from "@/hooks/use-habit-completions";

const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH_LABELS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Monday-first weekday index (0=Mon..6=Sun) for a date whose native getDay() is 0=Sun..6=Sat. */
function mondayIndex(d: Date) {
  return (d.getDay() + 6) % 7;
}

interface DayCell {
  date: Date;
  inMonth: boolean;
}

function buildGrid(viewDate: Date): DayCell[] {
  const firstOfMonth = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);
  const lastOfMonth = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0);
  const gridStart = new Date(firstOfMonth);
  gridStart.setDate(gridStart.getDate() - mondayIndex(firstOfMonth));
  const gridEnd = new Date(lastOfMonth);
  gridEnd.setDate(gridEnd.getDate() + (6 - mondayIndex(lastOfMonth)));

  const days: DayCell[] = [];
  for (let d = new Date(gridStart); d <= gridEnd; d.setDate(d.getDate() + 1)) {
    days.push({ date: new Date(d), inMonth: d.getMonth() === viewDate.getMonth() });
  }
  return days;
}

export function HabitMonthCalendar({
  habit,
  viewDate,
  onViewDateChange,
  completions,
  onSelectDay,
}: {
  habit: Habit;
  viewDate: Date;
  onViewDateChange: (date: Date) => void;
  completions: HabitCompletion[];
  onSelectDay: (completion: HabitCompletion) => void;
}) {
  const today = startOfDay(new Date());
  const habitStart = startOfDay(new Date(habit.startDate));
  const grid = buildGrid(viewDate);

  function completionFor(date: Date) {
    return completions.find((c) => sameDay(new Date(c.date), date));
  }

  function goToMonth(offset: number) {
    onViewDateChange(new Date(viewDate.getFullYear(), viewDate.getMonth() + offset, 1));
  }

  return (
    <Card>
      <CardContent>
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-lg font-semibold">
            {MONTH_LABELS[viewDate.getMonth()]} {viewDate.getFullYear()}
          </h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => goToMonth(-1)}
              className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
              aria-label="Previous month"
            >
              <DynamicIcon name="ChevronLeft" className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => goToMonth(1)}
              className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
              aria-label="Next month"
            >
              <DynamicIcon name="ChevronRight" className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-success" /> Done
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-primary" /> Partial
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border-2 border-border" /> Missed
          </span>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-y-3 text-center">
          {WEEKDAY_LABELS.map((label) => (
            <div key={label} className="text-xs font-medium text-muted-foreground">
              {label}
            </div>
          ))}

          {grid.map((cell) => {
            const isToday = sameDay(cell.date, today);
            const isFuture = cell.date > today;
            const isBeforeStart = cell.date < habitStart;
            const due = cell.inMonth && !isFuture && !isBeforeStart && isHabitDueToday(habit, cell.date);
            const completion = completionFor(cell.date);
            const clickable = cell.inMonth && !!completion;

            return (
              <button
                key={cell.date.toISOString()}
                type="button"
                disabled={!clickable}
                onClick={() => completion && onSelectDay(completion)}
                className={cn(
                  "mx-auto flex flex-col items-center gap-1.5 rounded-lg py-1",
                  clickable && "cursor-pointer hover:bg-muted",
                  !clickable && "cursor-default"
                )}
              >
                <span
                  className={cn(
                    "text-sm",
                    !cell.inMonth && "text-muted-foreground/40",
                    cell.inMonth && isFuture && "text-muted-foreground/50",
                    cell.inMonth && !isFuture && "text-foreground",
                    isToday && "font-bold"
                  )}
                >
                  {cell.date.getDate()}
                </span>
                <span
                  className={cn(
                    "h-2.5 w-2.5 rounded-full",
                    cell.inMonth &&
                      !isFuture &&
                      !isBeforeStart &&
                      (completion?.status === "PARTIAL"
                        ? "bg-primary"
                        : completion
                          ? "bg-success"
                          : due
                            ? "border-2 border-border"
                            : "bg-transparent")
                  )}
                />
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
