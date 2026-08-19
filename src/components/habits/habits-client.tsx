"use client";

import { useState } from "react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { DynamicIcon } from "@/components/dynamic-icon";
import { HabitCard } from "./habit-card";
import { HabitFormDialog } from "./habit-form-dialog";
import { useHabits, type Habit } from "@/hooks/use-habits";

const TABS = [
  { value: "ACTIVE", label: "Active" },
  { value: "PAUSED", label: "Paused" },
  { value: "ARCHIVED", label: "Archived" },
];

export function HabitsClient() {
  const [tab, setTab] = useState("ACTIVE");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const { data, isLoading } = useHabits(tab);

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
        description="Create, track, and adjust the habits that make up your system."
        action={
          <Button onClick={openCreate}>
            <DynamicIcon name="Plus" className="h-4 w-4" /> New habit
          </Button>
        }
      />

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
      ) : !data?.habits.length ? (
        <EmptyState
          icon="Sparkles"
          title={tab === "ACTIVE" ? "Your journey starts with one small habit." : `No ${tab.toLowerCase()} habits.`}
          description={tab === "ACTIVE" ? "Create a habit to start tracking your progress." : undefined}
          action={
            tab === "ACTIVE" ? (
              <Button onClick={openCreate} className="mt-2">
                Create your first habit
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-2.5">
          {data.habits.map((habit) => (
            <HabitCard key={habit.id} habit={habit} onEdit={() => openEdit(habit)} />
          ))}
        </div>
      )}

      <HabitFormDialog open={dialogOpen} onOpenChange={setDialogOpen} habit={editingHabit} />
    </div>
  );
}
