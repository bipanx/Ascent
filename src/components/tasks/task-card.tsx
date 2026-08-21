"use client";

import { useState } from "react";
import { toast } from "sonner";
import { DynamicIcon } from "@/components/dynamic-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { TASK_PRIORITY_LABELS } from "@/lib/constants";
import { celebrateCompletion } from "@/lib/celebrate";
import {
  useCompleteTaskMutation,
  useTaskNotDoneMutation,
  useDeleteTask,
  useUpdateTask,
  type Task,
} from "@/hooks/use-tasks";
import { cn } from "@/lib/utils";

const PRIORITY_TONE: Record<string, string> = {
  MUST_DO: "text-destructive",
  SHOULD_DO: "text-streak",
  COULD_DO: "text-muted-foreground",
};

export function TaskCard({ task, onEdit }: { task: Task; onEdit: () => void }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const complete = useCompleteTaskMutation();
  const notDone = useTaskNotDoneMutation();
  const update = useUpdateTask();
  const del = useDeleteTask();

  const done = task.status === "DONE";
  const skipped = task.status === "SKIPPED";
  const cancelled = task.status === "CANCELLED";
  const active = !done && !skipped && !cancelled;

  const overdue =
    active &&
    !!task.dueDate &&
    new Date(task.dueDate) < new Date(new Date().toDateString());

  async function handleComplete() {
    try {
      const result = await complete.mutateAsync(task.id);
      celebrateCompletion(result as never);
      toast.success("Task done!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't complete this task.");
    }
  }

  async function handleNotDone() {
    try {
      await notDone.mutateAsync(task.id);
      toast.message("No problem — you can try this again anytime.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  async function setStatus(status: string) {
    try {
      await update.mutateAsync({ id: task.id, data: { status } });
      toast.success(status === "TODO" ? "Moved back to To do" : status === "IN_PROGRESS" ? "Marked in progress" : "Task cancelled");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  async function handleDelete() {
    try {
      await del.mutateAsync(task.id);
      toast.success("Task deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setConfirmDelete(false);
    }
  }

  return (
    <div className={cn("flex items-center gap-3 rounded-xl border border-border p-4", !active && "opacity-60")}>
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-muted">
        <DynamicIcon
          name={done ? "CheckCircle2" : cancelled ? "XCircle" : skipped ? "CircleMinus" : "Circle"}
          className={cn("h-5 w-5", done && "text-success")}
        />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className={cn("truncate text-sm font-medium", done && "line-through text-muted-foreground")}>{task.title}</p>
          {skipped && <Badge variant="secondary" className="text-[10px]">Not done</Badge>}
          {cancelled && <Badge variant="secondary" className="text-[10px]">Cancelled</Badge>}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
          <span className={PRIORITY_TONE[task.priority]}>{TASK_PRIORITY_LABELS[task.priority]}</span>
          <span>·</span>
          <span>{task.category}</span>
          {task.dueDate && (
            <>
              <span>·</span>
              <span className={cn(overdue && "text-destructive")}>
                Due {new Date(task.dueDate).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                {task.dueTime ? ` at ${task.dueTime}` : ""}
              </span>
            </>
          )}
        </div>
      </div>

      {active && (
        <div className="flex shrink-0 gap-1.5">
          <Button size="sm" variant="ghost" onClick={handleNotDone} disabled={notDone.isPending}>
            <DynamicIcon name="X" className="h-4 w-4" />
          </Button>
          <Button size="sm" variant="outline" onClick={handleComplete} disabled={complete.isPending}>
            <DynamicIcon name="Check" className="h-4 w-4" /> Done
          </Button>
        </div>
      )}

      <DropdownMenu>
        <DropdownMenuTrigger className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted">
          <DynamicIcon name="EllipsisVertical" className="h-4 w-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={onEdit}>
            <DynamicIcon name="Pencil" className="h-4 w-4" /> Edit
          </DropdownMenuItem>
          {task.status === "TODO" && (
            <DropdownMenuItem onClick={() => setStatus("IN_PROGRESS")}>
              <DynamicIcon name="Play" className="h-4 w-4" /> Mark in progress
            </DropdownMenuItem>
          )}
          {(skipped || task.status === "IN_PROGRESS") && (
            <DropdownMenuItem onClick={() => setStatus("TODO")}>
              <DynamicIcon name="RotateCcw" className="h-4 w-4" /> Move back to To do
            </DropdownMenuItem>
          )}
          {active && (
            <DropdownMenuItem onClick={() => setStatus("CANCELLED")}>
              <DynamicIcon name="Ban" className="h-4 w-4" /> Cancel
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={() => setConfirmDelete(true)}>
            <DynamicIcon name="Trash2" className="h-4 w-4" /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete &ldquo;{task.title}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>This permanently removes the task. This can&apos;t be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
