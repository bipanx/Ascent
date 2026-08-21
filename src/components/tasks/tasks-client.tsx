"use client";

import { useState } from "react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { TaskCard } from "./task-card";
import { TaskFormDialog } from "./task-form-dialog";
import { TaskQuickAdd } from "./task-quick-add";
import { useTasks, type Task } from "@/hooks/use-tasks";

const TABS = [
  { value: "OPEN", label: "Open" },
  { value: "DONE", label: "Done" },
  { value: "ALL", label: "All" },
];

export function TasksClient() {
  const [tab, setTab] = useState("OPEN");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  // "Open" isn't a single DB status — fetch everything and filter client-side
  // so TODO/IN_PROGRESS both show together.
  const { data, isLoading } = useTasks(tab === "ALL" ? undefined : tab === "DONE" ? "DONE" : undefined);

  const tasks =
    tab === "OPEN"
      ? (data?.tasks ?? []).filter((t) => t.status === "TODO" || t.status === "IN_PROGRESS")
      : data?.tasks ?? [];

  function openCreate() {
    setEditingTask(null);
    setDialogOpen(true);
  }

  function openEdit(task: Task) {
    setEditingTask(task);
    setDialogOpen(true);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-6">
      <PageHeader
        title="Tasks"
        description="One-time and irregular things to get done — separate from your recurring habits."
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

      <TaskQuickAdd />

      {isLoading ? (
        <div className="space-y-2.5">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : !tasks.length ? (
        <EmptyState
          icon="SquareCheck"
          title={tab === "OPEN" ? "Your day is clear ✨" : `No ${tab.toLowerCase()} tasks.`}
          description={tab === "OPEN" ? "Want to add something?" : undefined}
          action={
            tab === "OPEN" ? (
              <Button onClick={openCreate} className="mt-2">
                Add a task
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-2.5">
          {tasks.map((task) => (
            <TaskCard key={task.id} task={task} onEdit={() => openEdit(task)} />
          ))}
        </div>
      )}

      <TaskFormDialog open={dialogOpen} onOpenChange={setDialogOpen} task={editingTask} />
    </div>
  );
}
