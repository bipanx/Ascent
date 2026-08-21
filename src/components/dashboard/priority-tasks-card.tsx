"use client";

import Link from "next/link";
import { toast } from "sonner";
import { DynamicIcon } from "@/components/dynamic-icon";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { celebrateCompletion } from "@/lib/celebrate";
import { TASK_PRIORITY_LABELS } from "@/lib/constants";
import { useCompleteTaskMutation } from "@/hooks/use-tasks";
import type { DashboardPriorityTask } from "@/hooks/use-dashboard";
import { cn } from "@/lib/utils";

const PRIORITY_TONE: Record<string, string> = {
  MUST_DO: "text-destructive",
  SHOULD_DO: "text-streak",
  COULD_DO: "text-muted-foreground",
};

function TaskRow({ task }: { task: DashboardPriorityTask }) {
  const complete = useCompleteTaskMutation();

  async function handleComplete() {
    try {
      const result = await complete.mutateAsync(task.id);
      celebrateCompletion(result as never);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't complete this task.");
    }
  }

  const overdue = task.dueDate && new Date(task.dueDate) < new Date(new Date().toDateString());

  return (
    <div className="flex items-center gap-3 rounded-xl border border-border p-3.5">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{task.title}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
          <span className={PRIORITY_TONE[task.priority]}>{TASK_PRIORITY_LABELS[task.priority]}</span>
          {task.dueDate && (
            <span className={cn(overdue && "text-destructive")}>
              · Due {new Date(task.dueDate).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
            </span>
          )}
        </div>
      </div>
      <Button size="icon" variant="outline" className="shrink-0 rounded-full" disabled={complete.isPending} onClick={handleComplete} aria-label={`Mark ${task.title} as complete`}>
        <DynamicIcon name="Check" className="h-4 w-4" />
      </Button>
    </div>
  );
}

/** "MUST DO" section of the Today page (spec §15) — overdue/due-today/undated-MUST_DO tasks, priority-sorted. */
export function PriorityTasksCard({
  tasks,
  moreCount,
  stats,
}: {
  tasks: DashboardPriorityTask[];
  moreCount: number;
  stats: { completed: number; total: number };
}) {
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-baseline gap-2">
          <h2 className="font-heading text-lg font-semibold">Today&apos;s priorities</h2>
          {stats.total > 0 && (
            <span className="text-xs font-medium text-muted-foreground">
              {stats.completed}/{stats.total} done today
            </span>
          )}
        </div>
        <Link href="/tasks" className="text-xs font-medium text-muted-foreground hover:text-foreground">
          View all tasks
        </Link>
      </div>
      {tasks.length === 0 ? (
        <EmptyState
          icon="SquareCheck"
          title="Nothing urgent today."
          description="Add a task if something specific needs to get done."
          className="py-10"
        />
      ) : (
        <div className="space-y-2.5">
          {tasks.map((task) => (
            <TaskRow key={task.id} task={task} />
          ))}
          {moreCount > 0 && (
            <Link href="/tasks" className="block text-center text-xs text-muted-foreground hover:text-foreground">
              +{moreCount} more task{moreCount === 1 ? "" : "s"}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
