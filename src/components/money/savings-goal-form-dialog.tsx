"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MoneyInput } from "./money-input";
import { SAVINGS_GOAL_CATEGORIES, SAVINGS_GOAL_PRIORITIES, type SavingsGoalInput } from "@/lib/validations/finance";
import { fromMinor } from "@/lib/money";
import { useCreateSavingsGoal, useUpdateSavingsGoal, type SavingsGoal } from "@/hooks/use-money";
import { useGoals } from "@/hooks/use-goals";

const CATEGORY_LABELS: Record<string, string> = {
  EMERGENCY_FUND: "Emergency Fund",
  LAPTOP: "New Laptop",
  TRAVEL: "Travel",
  EDUCATION: "Education",
  HOUSE: "House",
  CAR: "Car",
  CUSTOM: "Custom",
};

const PRIORITY_LABELS: Record<string, string> = { LOW: "Low", MEDIUM: "Medium", HIGH: "High" };
const NONE = "__none__";

interface FormState {
  name: string;
  category: string;
  targetAmount: string;
  targetDate: string;
  description: string;
  priority: string;
  linkedGoalId: string;
}

function defaultState(): FormState {
  return { name: "", category: "EMERGENCY_FUND", targetAmount: "", targetDate: "", description: "", priority: "MEDIUM", linkedGoalId: NONE };
}

function goalToForm(g: SavingsGoal): FormState {
  return {
    name: g.name,
    category: g.category,
    targetAmount: String(fromMinor(g.targetAmount)),
    targetDate: g.targetDate ? g.targetDate.slice(0, 10) : "",
    description: g.description ?? "",
    priority: g.priority,
    linkedGoalId: g.linkedGoalId ?? NONE,
  };
}

/** Covers both the "Savings Goals" (money spec §12) and "Financial Goals" (money spec §20) creation flow — same model, see SavingsGoal in prisma/schema.prisma. */
export function SavingsGoalFormDialog({
  open,
  onOpenChange,
  goal,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goal?: SavingsGoal | null;
}) {
  const [form, setForm] = useState<FormState>(defaultState());
  const createGoal = useCreateSavingsGoal();
  const updateGoal = useUpdateSavingsGoal();
  const { data: goalsData } = useGoals();
  const saving = createGoal.isPending || updateGoal.isPending;

  const key = `${open}:${goal?.id ?? ""}`;
  const [prevKey, setPrevKey] = useState(key);
  if (key !== prevKey) {
    setPrevKey(key);
    if (open) setForm(goal ? goalToForm(goal) : defaultState());
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (form.name.trim().length < 2) {
      toast.error("Give this goal a name.");
      return;
    }
    const targetAmountNum = Number(form.targetAmount);
    if (!targetAmountNum || targetAmountNum <= 0) {
      toast.error("Enter a target amount greater than zero.");
      return;
    }

    const payload = {
      name: form.name.trim(),
      category: form.category,
      targetAmount: targetAmountNum,
      targetDate: form.targetDate ? new Date(form.targetDate) : null,
      description: form.description || undefined,
      priority: form.priority,
      linkedGoalId: form.linkedGoalId === NONE ? null : form.linkedGoalId,
    } as unknown as Partial<SavingsGoalInput>;

    try {
      if (goal) {
        await updateGoal.mutateAsync({ id: goal.id, data: payload });
        toast.success("Goal updated");
      } else {
        await createGoal.mutateAsync(payload);
        toast.success("Savings goal created");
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
          <DialogTitle>{goal ? "Edit savings goal" : "New savings goal"}</DialogTitle>
          <DialogDescription>{goal ? "Update the details of this goal." : "Something specific you're saving toward."}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="goal-name">Name</Label>
            <Input id="goal-name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Emergency Fund" autoFocus />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={form.category} onValueChange={(v) => v && setForm((f) => ({ ...f, category: v }))}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {SAVINGS_GOAL_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{CATEGORY_LABELS[c]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Priority</Label>
              <Select value={form.priority} onValueChange={(v) => v && setForm((f) => ({ ...f, priority: v }))}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {SAVINGS_GOAL_PRIORITIES.map((p) => <SelectItem key={p} value={p}>{PRIORITY_LABELS[p]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <MoneyInput id="goal-target" label="Target amount" value={form.targetAmount} onChange={(v) => setForm((f) => ({ ...f, targetAmount: v }))} required />
            <div className="space-y-2">
              <Label htmlFor="goal-target-date">Target date (optional)</Label>
              <Input id="goal-target-date" type="date" value={form.targetDate} onChange={(e) => setForm((f) => ({ ...f, targetDate: e.target.value }))} />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Linked goal (optional)</Label>
            <Select value={form.linkedGoalId} onValueChange={(v) => v && setForm((f) => ({ ...f, linkedGoalId: v }))}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>None</SelectItem>
                {goalsData?.goals.map((g) => <SelectItem key={g.id} value={g.id}>{g.title}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="goal-description">Description (optional)</Label>
            <Textarea id="goal-description" rows={2} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : goal ? "Save changes" : "Create goal"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
