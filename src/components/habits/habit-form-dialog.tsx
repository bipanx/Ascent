"use client";

import { useEffect, useState } from "react";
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
import { DynamicIcon } from "@/components/dynamic-icon";
import { cn } from "@/lib/utils";
import { HABIT_CATEGORIES, FREQUENCY_TYPES, DIFFICULTIES, type HabitInput } from "@/lib/validations/habits";
import { CATEGORY_COLORS, FREQUENCY_LABELS, DIFFICULTY_LABELS } from "@/lib/constants";
import { useCreateHabit, useUpdateHabit, type Habit } from "@/hooks/use-habits";

const ICON_CHOICES = [
  "Sparkles", "Footprints", "BookOpen", "GlassWater", "Timer", "Dumbbell",
  "Moon", "Sun", "Brain", "Wallet", "Heart", "Users", "Pencil", "Music", "Utensils", "Bike",
];

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

interface FormState {
  name: string;
  description: string;
  icon: string;
  category: string;
  frequencyType: string;
  days: number[];
  targetPerPeriod: number;
  reminderTime: string;
  difficulty: string;
  notes: string;
}

const DEFAULT_STATE: FormState = {
  name: "",
  description: "",
  icon: "Sparkles",
  category: "Personal Growth",
  frequencyType: "DAILY",
  days: [],
  targetPerPeriod: 1,
  reminderTime: "",
  difficulty: "MEDIUM",
  notes: "",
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
  const saving = createHabit.isPending || updateHabit.isPending;

  useEffect(() => {
    if (!open) return;
    if (habit) {
      const config = (habit.frequencyConfig as { days?: number[] } | null) ?? {};
      setForm({
        name: habit.name,
        description: habit.description ?? "",
        icon: habit.icon,
        category: habit.category,
        frequencyType: habit.frequencyType,
        days: config.days ?? [],
        targetPerPeriod: habit.targetPerPeriod,
        reminderTime: habit.reminderTime ?? "",
        difficulty: habit.difficulty,
        notes: habit.notes ?? "",
      });
    } else {
      setForm(DEFAULT_STATE);
    }
  }, [open, habit]);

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
      reminderTime: form.reminderTime || undefined,
      difficulty: form.difficulty,
      notes: form.notes || undefined,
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

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="reminder">Reminder time (optional)</Label>
              <Input
                id="reminder"
                type="time"
                value={form.reminderTime}
                onChange={(e) => setForm((f) => ({ ...f, reminderTime: e.target.value }))}
              />
            </div>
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
          </div>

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
