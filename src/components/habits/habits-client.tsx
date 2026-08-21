"use client";

import { useMemo, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { DynamicIcon } from "@/components/dynamic-icon";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent } from "@/components/ui/card";
import { XPBar } from "@/components/gamification/xp-bar";
import { HabitCard } from "./habit-card";
import { HabitFormDialog } from "./habit-form-dialog";
import { useHabits, type Habit } from "@/hooks/use-habits";
import { useDashboard } from "@/hooks/use-dashboard";
import { isHabitDueToday } from "@/lib/habits/due-today";

const TABS = [
  { value: "ACTIVE", label: "Active" },
  { value: "PAUSED", label: "Paused" },
  { value: "ARCHIVED", label: "Archived" },
];

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * Spec §24's "due now > high priority > incomplete > completed" reduced to
 * what the data model actually supports: Habit has no explicit priority
 * field, so "high priority" collapses into reminder-time ordering within
 * the due bucket (a habit whose reminder has already passed floats above
 * one that isn't due yet today).
 */
function habitOrderBucket(habit: Habit, today: Date, nowHHMM: string): number {
  if (habit.todayCompletionStatus) return 3; // completed today
  if (!isHabitDueToday(habit, today)) return 2; // not due today
  if (habit.reminderTime && habit.reminderTime <= nowHHMM) return 0; // due now
  return 1; // due today, reminder hasn't hit yet (or no reminder set)
}

function sortActiveHabits(habits: Habit[]): Habit[] {
  const today = startOfDay(new Date());
  const nowHHMM = new Date().toTimeString().slice(0, 5);
  return [...habits].sort((a, b) => {
    const bucketDiff = habitOrderBucket(a, today, nowHHMM) - habitOrderBucket(b, today, nowHHMM);
    if (bucketDiff !== 0) return bucketDiff;
    if (a.reminderTime && b.reminderTime) return a.reminderTime.localeCompare(b.reminderTime);
    if (a.reminderTime) return -1;
    if (b.reminderTime) return 1;
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });
}

export function HabitsClient() {
  const [tab, setTab] = useState("ACTIVE");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const { data, isLoading } = useHabits(tab);
  const { data: dashboard } = useDashboard();

  const orderedHabits = useMemo(() => {
    if (!data?.habits) return [];
    // Ordering only makes sense for the Active tab — Paused/Archived habits
    // aren't "due" in any meaningful sense, so they stay in creation order.
    return tab === "ACTIVE" ? sortActiveHabits(data.habits) : data.habits;
  }, [data, tab]);

  function openCreate() {
    setEditingHabit(null);
    setDialogOpen(true);
  }

  function openEdit(habit: Habit) {
    setEditingHabit(habit);
    setDialogOpen(true);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-6">
      <PageHeader
        title="Habits"
        description="Build consistency, one day at a time."
        action={
          <Button onClick={openCreate}>
            <DynamicIcon name="Plus" className="h-4 w-4" /> New habit
          </Button>
        }
      />

      {dashboard && (
        <Card>
          <CardContent className="space-y-4">
            <div>
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-medium">Today&apos;s progress</span>
                <span className="text-xs text-muted-foreground">
                  {dashboard.todayStats.completed} / {dashboard.todayStats.total} completed
                </span>
              </div>
              <Progress value={dashboard.todayStats.percent} className="mt-2 [&_[data-slot=progress-track]]:h-2.5" />
              {dashboard.todayStats.total > 0 && dashboard.todayStats.completed === dashboard.todayStats.total ? (
                <p className="mt-2 text-sm text-success">✨ All habits completed — nice work, you showed up today.</p>
              ) : (
                <p className="mt-1 text-xs text-muted-foreground">{dashboard.todayStats.percent}%</p>
              )}
            </div>
            <XPBar level={dashboard.profile.level} xpProgress={dashboard.profile.xpProgress} />
          </CardContent>
        </Card>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          {TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value}>
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {isLoading ? (
        <div className="space-y-2.5">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : !orderedHabits.length ? (
        // Spec §41's "Let AI suggest one" CTA is intentionally omitted here —
        // out of scope for this pass (see plan Part 1, item E).
        <EmptyState
          icon="Sparkles"
          title={tab === "ACTIVE" ? "Build your first habit." : `No ${tab.toLowerCase()} habits.`}
          description={
            tab === "ACTIVE" ? "Start with something small enough to actually stick." : undefined
          }
          action={
            tab === "ACTIVE" ? (
              <Button onClick={openCreate} className="mt-2">
                <DynamicIcon name="Plus" className="h-4 w-4" /> Create habit
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-2.5">
          {orderedHabits.map((habit) => (
            <HabitCard key={habit.id} habit={habit} onEdit={() => openEdit(habit)} />
          ))}
        </div>
      )}

      <HabitFormDialog open={dialogOpen} onOpenChange={setDialogOpen} habit={editingHabit} />
    </div>
  );
}
