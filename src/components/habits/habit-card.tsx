"use client";

import { useState } from "react";
import Link from "next/link";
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
import { CATEGORY_COLORS, FREQUENCY_LABELS, DIFFICULTY_LABELS } from "@/lib/constants";
import { celebrateCompletion } from "@/lib/celebrate";
import {
  useCompleteHabitMutation,
  useDeleteHabit,
  useDuplicateHabit,
  useUpdateHabit,
  type Habit,
} from "@/hooks/use-habits";
import { cn } from "@/lib/utils";

export function HabitCard({ habit, onEdit }: { habit: Habit; onEdit: () => void }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const complete = useCompleteHabitMutation();
  const update = useUpdateHabit();
  const duplicate = useDuplicateHabit();
  const del = useDeleteHabit();
  const color = CATEGORY_COLORS[habit.category] ?? "#6366F1";
  const archived = habit.status === "ARCHIVED";
  const paused = habit.status === "PAUSED";

  async function handleComplete(status: "DONE" | "PARTIAL") {
    try {
      const result = await complete.mutateAsync({ id: habit.id, status });
      // celebrateCompletion already toasts the XP/coins earned — a second
      // "Nice work!" toast on top of it would just be noise.
      celebrateCompletion(result as never);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't complete this habit.");
    }
  }

  async function setStatus(status: string) {
    try {
      await update.mutateAsync({ id: habit.id, data: { status } });
      toast.success(status === "ACTIVE" ? "Habit resumed" : status === "PAUSED" ? "Habit paused" : "Habit archived");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  async function handleDuplicate() {
    try {
      await duplicate.mutateAsync(habit.id);
      toast.success("Habit duplicated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  async function handleDelete() {
    try {
      await del.mutateAsync(habit.id);
      toast.success("Habit deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setConfirmDelete(false);
    }
  }

  return (
    <div className={cn("flex items-center gap-3 rounded-xl border border-border p-4", archived && "opacity-60")}>
      <Link href={`/habits/${habit.id}`} className="flex min-w-0 flex-1 items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: `${color}1F`, color }}>
          <DynamicIcon name={habit.icon} className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-sm font-medium hover:underline">{habit.name}</p>
            {paused && <Badge variant="secondary" className="text-[10px]">Paused</Badge>}
            {archived && <Badge variant="secondary" className="text-[10px]">Archived</Badge>}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
            <span>{habit.category}</span>
            <span>·</span>
            <span>{FREQUENCY_LABELS[habit.frequencyType]}</span>
            <span>·</span>
            <span>{DIFFICULTY_LABELS[habit.difficulty]}</span>
            {habit.currentStreak > 0 && (
              <span className="inline-flex items-center gap-0.5 text-streak">
                <DynamicIcon name="Flame" className="h-3 w-3" /> {habit.currentStreak}
              </span>
            )}
          </div>
        </div>
      </Link>

      {habit.status === "ACTIVE" && habit.todayCompletionStatus === "DONE" && (
        <Badge className="shrink-0 gap-1 border-transparent bg-success/15 text-success" aria-label={`${habit.name} completed today`}>
          <DynamicIcon name="Check" className="h-3.5 w-3.5" /> Completed
        </Badge>
      )}
      {habit.status === "ACTIVE" && habit.todayCompletionStatus === "PARTIAL" && (
        <Badge className="shrink-0 gap-1 border-transparent bg-primary/15 text-primary" aria-label={`${habit.name} partially completed today`}>
          <DynamicIcon name="CircleDashed" className="h-3.5 w-3.5" /> Partial
        </Badge>
      )}
      {habit.status === "ACTIVE" && !habit.todayCompletionStatus && (
        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            size="icon"
            variant="outline"
            className="h-10 w-10 rounded-full border-primary/40 text-primary hover:bg-primary/10"
            onClick={() => handleComplete("PARTIAL")}
            disabled={complete.isPending}
            aria-label={`Mark ${habit.name} as partially complete`}
          >
            <DynamicIcon name="CircleDashed" className="h-4 w-4" />
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-10"
            onClick={() => handleComplete("DONE")}
            disabled={complete.isPending}
            aria-label={`Mark ${habit.name} as complete`}
          >
            <DynamicIcon name="Check" className="h-4 w-4" /> Complete
          </Button>
        </div>
      )}

      <DropdownMenu>
        <DropdownMenuTrigger className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted">
          <DynamicIcon name="EllipsisVertical" className="h-4 w-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={onEdit}>
            <DynamicIcon name="Pencil" className="h-4 w-4" /> Edit
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleDuplicate}>
            <DynamicIcon name="Copy" className="h-4 w-4" /> Duplicate
          </DropdownMenuItem>
          {habit.status === "ACTIVE" && (
            <DropdownMenuItem onClick={() => setStatus("PAUSED")}>
              <DynamicIcon name="Pause" className="h-4 w-4" /> Pause
            </DropdownMenuItem>
          )}
          {paused && (
            <DropdownMenuItem onClick={() => setStatus("ACTIVE")}>
              <DynamicIcon name="Play" className="h-4 w-4" /> Resume
            </DropdownMenuItem>
          )}
          {!archived && (
            <DropdownMenuItem onClick={() => setStatus("ARCHIVED")}>
              <DynamicIcon name="Archive" className="h-4 w-4" /> Archive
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
            <AlertDialogTitle>Delete &ldquo;{habit.name}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the habit and its completion history. This can&apos;t be undone.
            </AlertDialogDescription>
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
