"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DynamicIcon } from "@/components/dynamic-icon";
import { cn } from "@/lib/utils";
import { useCreateTask } from "@/hooks/use-tasks";
import type { TaskInput } from "@/lib/validations/tasks";

type DueChoice = "none" | "today" | "tomorrow";

function dateFor(choice: DueChoice): Date | undefined {
  if (choice === "none") return undefined;
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  if (choice === "tomorrow") d.setDate(d.getDate() + 1);
  return d;
}

const EMPTY_STATE = { title: "", details: "", showDetails: false, due: "none" as DueChoice, showTime: false, time: "" };

/**
 * Google Tasks-style quick add — a fast, low-friction path to a plain task
 * (title + optional details/date/time) that sits alongside the full "New
 * task" dialog (priority/category/linked goal or habit) rather than
 * replacing it; this is for "add one thing quickly", that's for the rest.
 */
export function TaskQuickAdd() {
  const [expanded, setExpanded] = useState(false);
  const [state, setState] = useState(EMPTY_STATE);
  const createTask = useCreateTask();

  function collapse() {
    setExpanded(false);
    setState(EMPTY_STATE);
  }

  async function handleAdd() {
    const title = state.title.trim();
    if (title.length < 2) return;

    const payload = {
      title,
      description: state.showDetails && state.details.trim() ? state.details.trim() : undefined,
      dueDate: dateFor(state.due),
      dueTime: state.showTime && state.time ? state.time : undefined,
    } as unknown as Partial<TaskInput>;

    try {
      await createTask.mutateAsync(payload);
      toast.success("Task added");
      // Stay open, cleared, and focused — quick-add is built for adding
      // several things in a row without re-opening it each time.
      setState(EMPTY_STATE);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't add this task.");
    }
  }

  function handleTitleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAdd();
    } else if (e.key === "Escape") {
      collapse();
    }
  }

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className="flex w-full items-center gap-2 rounded-xl border border-dashed border-border p-3.5 text-sm font-medium text-primary hover:bg-muted/40"
      >
        <DynamicIcon name="CirclePlus" className="h-5 w-5" />
        Add a task
      </button>
    );
  }

  return (
    <div className="space-y-2.5 rounded-xl border border-border bg-muted/40 p-3.5">
      <div className="flex items-center gap-3">
        <DynamicIcon name="Circle" className="h-5 w-5 shrink-0 text-muted-foreground" />
        <Input
          value={state.title}
          onChange={(e) => setState((s) => ({ ...s, title: e.target.value }))}
          onKeyDown={handleTitleKeyDown}
          placeholder="Title"
          autoFocus
          className="border-none bg-transparent px-0 shadow-none focus-visible:ring-0"
        />
      </div>

      <div className="pl-8">
        {state.showDetails ? (
          <Textarea
            value={state.details}
            onChange={(e) => setState((s) => ({ ...s, details: e.target.value }))}
            placeholder="Details"
            rows={2}
            maxLength={1000}
            autoFocus
          />
        ) : (
          <button
            type="button"
            onClick={() => setState((s) => ({ ...s, showDetails: true }))}
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <DynamicIcon name="AlignLeft" className="h-4 w-4" /> Details
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 pl-8">
        <Pill
          label="Today"
          active={state.due === "today"}
          onClick={() => setState((s) => ({ ...s, due: s.due === "today" ? "none" : "today" }))}
        />
        <Pill
          label="Tomorrow"
          active={state.due === "tomorrow"}
          onClick={() => setState((s) => ({ ...s, due: s.due === "tomorrow" ? "none" : "tomorrow" }))}
        />
        <button
          type="button"
          onClick={() => setState((s) => ({ ...s, showTime: !s.showTime }))}
          aria-label="Set a time"
          aria-pressed={state.showTime}
          className={cn(
            "flex h-7 w-7 items-center justify-center rounded-full border text-muted-foreground transition-colors",
            state.showTime ? "border-primary bg-primary/10 text-primary" : "border-border hover:bg-muted"
          )}
        >
          <DynamicIcon name="Clock" className="h-3.5 w-3.5" />
        </button>
        {state.showTime && (
          <Input
            type="time"
            value={state.time}
            onChange={(e) => setState((s) => ({ ...s, time: e.target.value }))}
            className="h-7 w-28 text-xs"
          />
        )}
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" size="sm" onClick={collapse}>
          Cancel
        </Button>
        <Button size="sm" onClick={handleAdd} disabled={state.title.trim().length < 2 || createTask.isPending}>
          Add task
        </Button>
      </div>
    </div>
  );
}

function Pill({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
        active ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:bg-muted"
      )}
    >
      {label}
    </button>
  );
}
