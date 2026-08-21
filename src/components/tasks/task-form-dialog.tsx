"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TASK_CATEGORIES, TASK_PRIORITIES, type TaskInput } from "@/lib/validations/tasks";
import { TASK_PRIORITY_LABELS } from "@/lib/constants";
import { useCreateTask, useUpdateTask, type Task } from "@/hooks/use-tasks";
import { useGoals } from "@/hooks/use-goals";
import { useHabits } from "@/hooks/use-habits";

const NONE = "__none__";

interface FormState {
  title: string;
  description: string;
  dueDate: string; // yyyy-mm-dd, "" = none
  dueTime: string;
  priority: string;
  category: string;
  notes: string;
  goalId: string; // NONE = unlinked
  habitId: string;
}

const DEFAULT_STATE: FormState = {
  title: "",
  description: "",
  dueDate: "",
  dueTime: "",
  priority: "SHOULD_DO",
  category: "Other",
  notes: "",
  goalId: NONE,
  habitId: NONE,
};

function taskToForm(task: Task): FormState {
  return {
    title: task.title,
    description: task.description ?? "",
    dueDate: task.dueDate ? task.dueDate.slice(0, 10) : "",
    dueTime: task.dueTime ?? "",
    priority: task.priority,
    category: task.category,
    notes: task.notes ?? "",
    goalId: task.goalId ?? NONE,
    habitId: task.habitId ?? NONE,
  };
}

export function TaskFormDialog({
  open,
  onOpenChange,
  task,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task?: Task | null;
}) {
  const [form, setForm] = useState<FormState>(DEFAULT_STATE);
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const { data: goalsData } = useGoals();
  const { data: habitsData } = useHabits("ACTIVE");
  const saving = createTask.isPending || updateTask.isPending;

  // Adjust state during render on open/task change, rather than in an
  // effect — see src/components/habits/habit-form-dialog.tsx for the same
  // pattern and why.
  const [prevKey, setPrevKey] = useState(`${open}:${task?.id ?? ""}`);
  const key = `${open}:${task?.id ?? ""}`;
  if (key !== prevKey) {
    setPrevKey(key);
    if (open) setForm(task ? taskToForm(task) : DEFAULT_STATE);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (form.title.trim().length < 2) {
      toast.error("Give this task a title.");
      return;
    }

    const payload = {
      title: form.title.trim(),
      description: form.description || undefined,
      dueDate: form.dueDate ? new Date(form.dueDate) : null,
      dueTime: form.dueTime || undefined,
      priority: form.priority,
      category: form.category,
      notes: form.notes || undefined,
      goalId: form.goalId === NONE ? null : form.goalId,
      habitId: form.habitId === NONE ? null : form.habitId,
    } as unknown as Partial<TaskInput>;

    try {
      if (task) {
        await updateTask.mutateAsync({ id: task.id, data: payload });
        toast.success("Task updated");
      } else {
        await createTask.mutateAsync(payload);
        toast.success("Task created");
      }
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{task ? "Edit task" : "New task"}</DialogTitle>
          <DialogDescription>
            {task ? "Update the details of this task." : "A one-time or irregular thing to get done."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="task-title">Title</Label>
            <Input
              id="task-title"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. Submit assignment"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Priority</Label>
              <Select value={form.priority} onValueChange={(v) => v && setForm((f) => ({ ...f, priority: v }))}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TASK_PRIORITIES.map((p) => (
                    <SelectItem key={p} value={p}>{TASK_PRIORITY_LABELS[p]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={form.category} onValueChange={(v) => v && setForm((f) => ({ ...f, category: v }))}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TASK_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="due-date">Due date (optional)</Label>
              <Input
                id="due-date"
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="due-time">Due time (optional)</Label>
              <Input
                id="due-time"
                type="time"
                value={form.dueTime}
                onChange={(e) => setForm((f) => ({ ...f, dueTime: e.target.value }))}
                disabled={!form.dueDate}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Linked goal (optional)</Label>
              <Select value={form.goalId} onValueChange={(v) => v && setForm((f) => ({ ...f, goalId: v }))}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>None</SelectItem>
                  {goalsData?.goals.map((g) => (
                    <SelectItem key={g.id} value={g.id}>{g.title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Linked habit (optional)</Label>
              <Select value={form.habitId} onValueChange={(v) => v && setForm((f) => ({ ...f, habitId: v }))}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>None</SelectItem>
                  {habitsData?.habits.map((h) => (
                    <SelectItem key={h.id} value={h.id}>{h.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="task-description">Description (optional)</Label>
            <Textarea
              id="task-description"
              rows={2}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="task-notes">Notes (optional)</Label>
            <Textarea
              id="task-notes"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : task ? "Save changes" : "Create task"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
