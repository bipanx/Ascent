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
import { Switch } from "@/components/ui/switch";
import { DynamicIcon } from "@/components/dynamic-icon";
import { cn } from "@/lib/utils";
import { HABIT_CATEGORIES, FREQUENCY_TYPES, DIFFICULTIES, type HabitInput } from "@/lib/validations/habits";
import { CATEGORY_COLORS, FREQUENCY_LABELS, DIFFICULTY_LABELS } from "@/lib/constants";
import { DIFFICULTY_BASE_REWARD, type Difficulty } from "@/lib/gamification";
import { useCreateHabit, useUpdateHabit, type Habit } from "@/hooks/use-habits";
import { useGoals } from "@/hooks/use-goals";

const ICON_CHOICES = [
  "Sparkles", "Footprints", "BookOpen", "GlassWater", "Timer", "Dumbbell",
  "Moon", "Sun", "Brain", "Wallet", "Heart", "Users", "Pencil", "Music", "Utensils", "Bike",
];

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const NONE = "__none__";

function todayISODate() {
  return new Date().toISOString().slice(0, 10);
}

interface FormState {
  name: string;
  description: string;
  icon: string;
  category: string;
  frequencyType: string;
  days: number[];
  targetPerPeriod: number;
  reminderEnabled: boolean;
  reminderTime: string;
  difficulty: string;
  notes: string;
  goalId: string; // NONE = unlinked
  xpReward: string; // "" = use the difficulty default
  coinReward: string;
  startDate: string; // yyyy-mm-dd
}

const DEFAULT_STATE: FormState = {
  name: "",
  description: "",
  icon: "Sparkles",
  category: "Personal Growth",
  frequencyType: "DAILY",
  days: [],
  targetPerPeriod: 1,
  reminderEnabled: false,
  reminderTime: "",
  difficulty: "MEDIUM",
  notes: "",
  goalId: NONE,
  xpReward: "",
  coinReward: "",
  startDate: todayISODate(),
};

export function HabitFormDialog({
  open,
  onOpenChange,
  habit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  habit?: Habit | null;
}) {
  const [form, setForm] = useState<FormState>(DEFAULT_STATE);
  const createHabit = useCreateHabit();
  const updateHabit = useUpdateHabit();
  const { data: goalsData } = useGoals();
  const saving = createHabit.isPending || updateHabit.isPending;

  // Re-seed the form whenever the dialog transitions to open, mirroring
  // `habit` at that moment. Adjusting state during render (rather than in
  // an effect) is the pattern React recommends for "reset on prop change" —
  // it avoids an extra render pass. See https://react.dev/learn/you-might-not-need-an-effect
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      const config = (habit?.frequencyConfig as { days?: number[] } | null) ?? {};
      setForm(
        habit
          ? {
              name: habit.name,
              description: habit.description ?? "",
              icon: habit.icon,
              category: habit.category,
              frequencyType: habit.frequencyType,
              days: config.days ?? [],
              targetPerPeriod: habit.targetPerPeriod,
              reminderEnabled: !!habit.reminderTime,
              reminderTime: habit.reminderTime ?? "",
              difficulty: habit.difficulty,
              notes: habit.notes ?? "",
              goalId: habit.goalId ?? NONE,
              xpReward: habit.xpReward ? String(habit.xpReward) : "",
              coinReward: habit.coinReward ? String(habit.coinReward) : "",
              startDate: habit.startDate.slice(0, 10),
            }
          : DEFAULT_STATE
      );
    }
  }

  function toggleDay(day: number) {
    setForm((f) => ({ ...f, days: f.days.includes(day) ? f.days.filter((d) => d !== day) : [...f.days, day].sort() }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (form.name.trim().length < 2) {
      toast.error("Give this habit a name.");
      return;
    }

    const payload = {
      name: form.name.trim(),
      description: form.description || undefined,
      icon: form.icon,
      category: form.category,
      color: CATEGORY_COLORS[form.category] ?? "#6366F1",
      frequencyType: form.frequencyType,
      frequencyConfig: form.frequencyType === "SPECIFIC_DAYS" ? { days: form.days } : null,
      targetPerPeriod: form.targetPerPeriod,
      // Toggling the reminder off clears the time entirely rather than
      // just hiding the input, so "off" round-trips to a real null.
      reminderTime: form.reminderEnabled && form.reminderTime ? form.reminderTime : undefined,
      difficulty: form.difficulty,
      notes: form.notes || undefined,
      goalId: form.goalId === NONE ? null : form.goalId,
      // Blank/0 falls back to the difficulty-based default reward
      // (completeHabit()'s `habit.xpReward || base.xp`) — send undefined,
      // not 0, so that fallback keeps working.
      xpReward: form.xpReward ? Number(form.xpReward) : undefined,
      coinReward: form.coinReward ? Number(form.coinReward) : undefined,
      startDate: form.startDate ? new Date(form.startDate) : undefined,
    } as unknown as Partial<HabitInput>;

    try {
      if (habit) {
        await updateHabit.mutateAsync({ id: habit.id, data: payload });
        toast.success("Habit updated");
      } else {
        await createHabit.mutateAsync(payload);
        toast.success("Habit created");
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
          <DialogTitle>{habit ? "Edit habit" : "New habit"}</DialogTitle>
          <DialogDescription>
            {habit ? "Update the details of this habit." : "Small, specific habits are easier to keep."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="habit-name">Name</Label>
            <Input
              id="habit-name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Morning Run"
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label>Icon</Label>
            <div className="flex flex-wrap gap-2">
              {ICON_CHOICES.map((icon) => (
                <button
                  key={icon}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, icon }))}
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-lg border transition-colors",
                    form.icon === icon ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted"
                  )}
                >
                  <DynamicIcon name={icon} className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={form.category} onValueChange={(v) => v && setForm((f) => ({ ...f, category: v }))}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {HABIT_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Difficulty</Label>
              <Select value={form.difficulty} onValueChange={(v) => v && setForm((f) => ({ ...f, difficulty: v }))}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {DIFFICULTIES.map((d) => (
                    <SelectItem key={d} value={d}>{DIFFICULTY_LABELS[d]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Frequency</Label>
            <Select value={form.frequencyType} onValueChange={(v) => v && setForm((f) => ({ ...f, frequencyType: v }))}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {FREQUENCY_TYPES.map((f) => (
                  <SelectItem key={f} value={f}>{FREQUENCY_LABELS[f]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {form.frequencyType === "SPECIFIC_DAYS" && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {WEEKDAY_LABELS.map((label, i) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => toggleDay(i)}
                    className={cn(
                      "h-8 w-10 rounded-md border text-xs font-medium",
                      form.days.includes(i) ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:bg-muted"
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="reminder-toggle">Reminder</Label>
              <Switch
                id="reminder-toggle"
                checked={form.reminderEnabled}
                onCheckedChange={(checked) => setForm((f) => ({ ...f, reminderEnabled: checked }))}
              />
            </div>
            {form.reminderEnabled && (
              <Input
                id="reminder"
                type="time"
                value={form.reminderTime}
                onChange={(e) => setForm((f) => ({ ...f, reminderTime: e.target.value }))}
              />
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="target">Target per period</Label>
              <Input
                id="target"
                type="number"
                min={1}
                max={30}
                value={form.targetPerPeriod}
                onChange={(e) => setForm((f) => ({ ...f, targetPerPeriod: Number(e.target.value) || 1 }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="start-date">Start date</Label>
              <Input
                id="start-date"
                type="date"
                value={form.startDate}
                onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Goal (optional)</Label>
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

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="xp-reward">XP reward (optional)</Label>
              <Input
                id="xp-reward"
                type="number"
                min={0}
                max={200}
                placeholder={String(DIFFICULTY_BASE_REWARD[form.difficulty as Difficulty]?.xp ?? 10)}
                value={form.xpReward}
                onChange={(e) => setForm((f) => ({ ...f, xpReward: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="coin-reward">Coin reward (optional)</Label>
              <Input
                id="coin-reward"
                type="number"
                min={0}
                max={100}
                placeholder={String(DIFFICULTY_BASE_REWARD[form.difficulty as Difficulty]?.coins ?? 2)}
                value={form.coinReward}
                onChange={(e) => setForm((f) => ({ ...f, coinReward: e.target.value }))}
              />
            </div>
          </div>
          <p className="-mt-2 text-xs text-muted-foreground">Leave blank to use the difficulty default.</p>

          <div className="space-y-2">
            <Label htmlFor="description">Description (optional)</Label>
            <Textarea
              id="description"
              rows={2}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : habit ? "Save changes" : "Create habit"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
