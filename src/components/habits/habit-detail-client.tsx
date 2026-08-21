"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DynamicIcon } from "@/components/dynamic-icon";
import { HabitFormDialog } from "./habit-form-dialog";
import { HabitMonthCalendar } from "./habit-month-calendar";
import { HabitHistoryChart } from "./habit-history-chart";
import { HabitNoteDialog } from "./habit-note-dialog";
import { CATEGORY_COLORS, FREQUENCY_LABELS, DIFFICULTY_LABELS } from "@/lib/constants";
import { useHabit, useDeleteHabit, useDuplicateHabit, useUpdateHabit } from "@/hooks/use-habits";
import {
  useHabitCompletions,
  useHabitCompletionsRange,
  useUpdateCompletionNote,
  type HabitCompletion,
} from "@/hooks/use-habit-completions";
import { isHabitDueToday } from "@/lib/habits/due-today";

const HISTORY_RANGES = [
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "90", label: "3 months" },
  { value: "365", label: "1 year" },
];

// Spec §28 — canned questions the AI answers from this habit's real data
// (buildUserContext's per-habit completionRate30d/streak/status, matched by
// name). Routes into the existing Coach chat via its `?ask=` entry point
// rather than a bespoke inline answer surface.
const ASK_AI_QUESTIONS = [
  "Why am I struggling with this habit?",
  "When am I most consistent?",
  "How can I make this easier?",
  "Should I change the frequency?",
  "Create a better routine.",
];

function monthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

const dateFormatter = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "long", year: "numeric" });
const noteDateFormatter = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export function HabitDetailClient({ id }: { id: string }) {
  const router = useRouter();
  const { data, isLoading } = useHabit(id);
  const [viewDate, setViewDate] = useState(() => startOfDay(new Date()));
  const { data: completionsData, isLoading: completionsLoading } = useHabitCompletions(id, monthKey(viewDate));

  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [noteDialog, setNoteDialog] = useState<HabitCompletion | null>(null);
  const [historyRange, setHistoryRange] = useState("30");
  const { data: historyData, isLoading: historyLoading } = useHabitCompletionsRange(id, Number(historyRange));

  const update = useUpdateHabit();
  const duplicate = useDuplicateHabit();
  const del = useDeleteHabit();
  const updateNote = useUpdateCompletionNote(id);

  const completions = useMemo(() => completionsData?.completions ?? [], [completionsData]);

  const stats = useMemo(() => {
    if (!data?.habit) return { completed: 0, partial: 0, missed: 0, successRate: 0 };
    const habit = data.habit;
    const today = startOfDay(new Date());
    const habitStart = startOfDay(new Date(habit.startDate));
    const monthStart = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);
    const monthEnd = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0);
    const lastDueDay = monthEnd < today ? monthEnd : today;

    let dueCount = 0;
    for (let d = new Date(monthStart); d <= lastDueDay; d.setDate(d.getDate() + 1)) {
      if (d >= habitStart && isHabitDueToday(habit, d)) dueCount++;
    }

    const completed = completions.filter((c) => c.status !== "PARTIAL").length;
    const partial = completions.filter((c) => c.status === "PARTIAL").length;

    return {
      completed,
      partial,
      missed: Math.max(0, dueCount - completions.length),
      successRate: dueCount > 0 ? Math.round((completions.length / dueCount) * 100) : 0,
    };
  }, [data, completions, viewDate]);

  const notes = useMemo(
    () =>
      [...completions]
        .filter((c) => c.note)
        .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()),
    [completions]
  );

  const today = startOfDay(new Date());
  const isCurrentMonthView = viewDate.getFullYear() === today.getFullYear() && viewDate.getMonth() === today.getMonth();
  const todayCompletion = isCurrentMonthView ? completions.find((c) => sameDay(new Date(c.date), today)) : undefined;

  if (isLoading || !data?.habit) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-6">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  const habit = data.habit;
  const color = CATEGORY_COLORS[habit.category] ?? "#6366F1";
  const archived = habit.status === "ARCHIVED";
  const paused = habit.status === "PAUSED";

  async function setStatus(status: string) {
    try {
      await update.mutateAsync({ id, data: { status } });
      toast.success(status === "ACTIVE" ? "Habit resumed" : status === "PAUSED" ? "Habit paused" : "Habit archived");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  async function handleDuplicate() {
    try {
      await duplicate.mutateAsync(id);
      toast.success("Habit duplicated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  async function handleDelete() {
    try {
      await del.mutateAsync(id);
      toast.success("Habit deleted");
      router.push("/habits");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
      setConfirmDelete(false);
    }
  }

  function handleAddNote() {
    if (!todayCompletion) {
      toast.message("Complete today's habit to add a note.");
      return;
    }
    setNoteDialog(todayCompletion);
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-6">
      <Link href="/habits" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <DynamicIcon name="ChevronLeft" className="h-4 w-4" /> Back to Habits
      </Link>

      <Card>
        <CardContent className="flex flex-wrap items-start gap-4">
          <div
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: `${color}1F`, color }}
          >
            <DynamicIcon name={habit.icon} className="h-7 w-7" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-heading text-2xl font-bold tracking-tight">{habit.name}</h1>
              {paused && <Badge variant="secondary">Paused</Badge>}
              {archived && <Badge variant="secondary">Archived</Badge>}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <DynamicIcon name="BookOpen" className="h-3.5 w-3.5" /> {habit.category}
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <DynamicIcon name="RotateCw" className="h-3.5 w-3.5" /> {FREQUENCY_LABELS[habit.frequencyType]}
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <DynamicIcon name="BarChart3" className="h-3.5 w-3.5" /> {DIFFICULTY_LABELS[habit.difficulty]}
              </span>
              {habit.currentStreak > 0 && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 text-streak">
                    <DynamicIcon name="Flame" className="h-3.5 w-3.5" /> {habit.currentStreak} day streak
                  </span>
                </>
              )}
            </div>
            {habit.description && <p className="mt-2 text-sm text-muted-foreground">{habit.description}</p>}
            <p className="mt-2 text-xs text-muted-foreground">Created on {dateFormatter.format(new Date(habit.createdAt))}</p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger className={buttonVariants({ variant: "outline" })}>
                <DynamicIcon name="Sparkles" className="h-4 w-4 text-ai" /> Ask AI
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {ASK_AI_QUESTIONS.map((q) => (
                  <DropdownMenuItem
                    key={q}
                    onClick={() =>
                      router.push(`/coach?ask=${encodeURIComponent(`About my habit "${habit.name}": ${q}`)}`)
                    }
                  >
                    {q}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              <DynamicIcon name="Pencil" className="h-4 w-4" /> Edit
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted">
                <DynamicIcon name="EllipsisVertical" className="h-4 w-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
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
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard icon="CircleCheck" iconColor="text-success" value={stats.completed} label="Completed" caption="This month" />
        <StatCard icon="CircleDashed" iconColor="text-primary" value={stats.partial} label="Partial" caption="This month" />
        <StatCard icon="CircleDot" iconColor="text-muted-foreground" value={stats.missed} label="Missed" caption="This month" />
        <StatCard icon="Percent" iconColor="text-primary" value={`${stats.successRate}%`} label="Completion rate" caption="This month" />
        <StatCard icon="Flame" iconColor="text-streak" value={habit.currentStreak} label="Current streak" caption="days" />
        <StatCard icon="Trophy" iconColor="text-streak" value={habit.bestStreak} label="Best streak" caption="days" />
      </div>

      <Card>
        <CardContent>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-heading text-lg font-semibold">History</h2>
            <Tabs value={historyRange} onValueChange={setHistoryRange}>
              <TabsList>
                {HISTORY_RANGES.map((r) => (
                  <TabsTrigger key={r.value} value={r.value}>
                    {r.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>
          <div className="mt-4">
            {historyLoading ? (
              <Skeleton className="h-[200px]" />
            ) : (
              <HabitHistoryChart habit={habit} completions={historyData?.completions ?? []} days={Number(historyRange)} />
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {completionsLoading ? (
            <Skeleton className="h-96" />
          ) : (
            <HabitMonthCalendar
              habit={habit}
              viewDate={viewDate}
              onViewDateChange={setViewDate}
              completions={completions}
              onSelectDay={(completion) => setNoteDialog(completion)}
            />
          )}
        </div>

        <Card>
          <CardContent>
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-lg font-semibold">Notes</h2>
              <button type="button" onClick={handleAddNote} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                <DynamicIcon name="Plus" className="h-3.5 w-3.5" /> Add note
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {notes.length === 0 ? (
                <EmptyState icon="NotebookPen" title="No notes yet" description="Notes you add when you complete this habit show up here." />
              ) : (
                notes.map((note) => (
                  <div key={note.id} className="rounded-xl bg-muted/50 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm">{note.note}</p>
                      <DropdownMenu>
                        <DropdownMenuTrigger className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted">
                          <DynamicIcon name="EllipsisVertical" className="h-3.5 w-3.5" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setNoteDialog(note)}>
                            <DynamicIcon name="Pencil" className="h-4 w-4" /> Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            variant="destructive"
                            onClick={async () => {
                              try {
                                await updateNote.mutateAsync({ completionId: note.id, note: null });
                                toast.success("Note removed");
                              } catch (err) {
                                toast.error(err instanceof Error ? err.message : "Couldn't remove this note.");
                              }
                            }}
                          >
                            <DynamicIcon name="Trash2" className="h-4 w-4" /> Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">{noteDateFormatter.format(new Date(note.completedAt))}</p>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <HabitFormDialog open={editOpen} onOpenChange={setEditOpen} habit={habit} />

      <HabitNoteDialog
        habitId={id}
        open={noteDialog !== null}
        onOpenChange={(open) => !open && setNoteDialog(null)}
        completionId={noteDialog?.id ?? null}
        dateLabel={noteDialog ? dateFormatter.format(new Date(noteDialog.date)) : ""}
        initialNote={noteDialog?.note ?? ""}
      />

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

function StatCard({
  icon,
  iconColor,
  value,
  label,
  caption,
}: {
  icon: string;
  iconColor: string;
  value: string | number;
  label: string;
  caption: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3">
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted ${iconColor}`}>
          <DynamicIcon name={icon} className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="font-heading text-xl font-bold leading-tight">{value}</p>
          <p className="truncate text-sm font-medium">{label}</p>
          <p className="text-xs text-muted-foreground">{caption}</p>
        </div>
      </CardContent>
    </Card>
  );
}
