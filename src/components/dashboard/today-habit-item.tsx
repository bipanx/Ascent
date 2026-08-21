"use client";

import { useState } from "react";
import { toast } from "sonner";
import { DynamicIcon } from "@/components/dynamic-icon";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { CATEGORY_COLORS, FREQUENCY_LABELS } from "@/lib/constants";
import { celebrateCompletion } from "@/lib/celebrate";
import { useCompleteHabit, type DashboardHabit } from "@/hooks/use-dashboard";

export function TodayHabitItem({ habit }: { habit: DashboardHabit }) {
  const completeHabit = useCompleteHabit();
  const [justCompletedStatus, setJustCompletedStatus] = useState<"DONE" | "PARTIAL" | null>(null);
  const color = CATEGORY_COLORS[habit.category] ?? "#6366F1";

  async function handleComplete(status: "DONE" | "PARTIAL") {
    if (habit.todayCompletionStatus || completeHabit.isPending) return;
    try {
      const result = await completeHabit.mutateAsync({ habitId: habit.id, status });
      setJustCompletedStatus(status);
      celebrateCompletion(result);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't complete this habit.");
    }
  }

  const completionStatus = habit.todayCompletionStatus ?? justCompletedStatus;
  const done = completionStatus === "DONE";
  const partial = completionStatus === "PARTIAL";

  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-xl border border-border p-3.5 transition-colors",
        (done || partial) && "bg-muted/40"
      )}
    >
      <div
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
        style={{ backgroundColor: `${color}1F`, color }}
      >
        <DynamicIcon name={habit.icon} className="h-5 w-5" />
      </div>

      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-sm font-medium", done && "text-muted-foreground line-through")}>
          {habit.name}
        </p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
          <span>{FREQUENCY_LABELS[habit.frequencyType]}</span>
          {habit.currentStreak > 0 && (
            <span className="inline-flex items-center gap-0.5 text-streak">
              <DynamicIcon name="Flame" className="h-3 w-3" /> {habit.currentStreak}
            </span>
          )}
          {habit.reminderTime && (
            <span className="inline-flex items-center gap-0.5">
              <DynamicIcon name="Clock" className="h-3 w-3" /> {habit.reminderTime}
            </span>
          )}
        </div>
      </div>

      {!done && !partial && (
        <Badge variant="secondary" className="hidden shrink-0 text-xs sm:inline-flex">
          +{habit.xpReward} XP
        </Badge>
      )}

      {!done && !partial && (
        <Button
          size="icon"
          variant="outline"
          className="h-10 w-10 shrink-0 rounded-full border-primary/40 text-primary hover:bg-primary/10"
          disabled={completeHabit.isPending}
          onClick={() => handleComplete("PARTIAL")}
          aria-label={`Mark ${habit.name} as partially complete`}
        >
          <DynamicIcon name="CircleDashed" className="h-4 w-4" />
        </Button>
      )}

      <Button
        size="icon"
        variant={done || partial ? "secondary" : "outline"}
        className={cn(
          "h-10 w-10 shrink-0 rounded-full",
          done && "border-success bg-success/15 text-success",
          partial && "border-primary bg-primary/15 text-primary"
        )}
        disabled={done || partial || completeHabit.isPending}
        onClick={() => handleComplete("DONE")}
        aria-label={done ? `${habit.name} completed today` : partial ? `${habit.name} partially completed today` : `Mark ${habit.name} as complete`}
      >
        <DynamicIcon name={done ? "Check" : partial ? "CircleDashed" : "Circle"} className="h-4 w-4" />
      </Button>
    </div>
  );
}
