"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { MoneyInput } from "./money-input";
import { EXPENSE_CATEGORIES, BUDGET_PERIODS, type BudgetInput } from "@/lib/validations/finance";
import { fromMinor } from "@/lib/money";
import { useCreateBudget, useUpdateBudget, type BudgetStatus } from "@/hooks/use-money";

const PERIOD_LABELS: Record<string, string> = { MONTHLY: "Monthly", WEEKLY: "Weekly", CUSTOM: "Custom" };

interface FormState {
  category: string;
  period: string;
  amount: string;
}

function defaultState(): FormState {
  return { category: EXPENSE_CATEGORIES[0], period: "MONTHLY", amount: "" };
}

function budgetToForm(b: BudgetStatus): FormState {
  return { category: b.category, period: b.period, amount: String(fromMinor(b.amount)) };
}

/** One budget per category/period (money spec §9) — spending against it is always computed live, never re-entered. */
export function BudgetFormDialog({
  open,
  onOpenChange,
  budget,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  budget?: BudgetStatus | null;
}) {
  const [form, setForm] = useState<FormState>(defaultState());
  const createBudget = useCreateBudget();
  const updateBudget = useUpdateBudget();
  const saving = createBudget.isPending || updateBudget.isPending;

  const key = `${open}:${budget?.id ?? ""}`;
  const [prevKey, setPrevKey] = useState(key);
  if (key !== prevKey) {
    setPrevKey(key);
    if (open) setForm(budget ? budgetToForm(budget) : defaultState());
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const amountNum = Number(form.amount);
    if (!amountNum || amountNum <= 0) {
      toast.error("Enter an amount greater than zero.");
      return;
    }

    const payload = { category: form.category, period: form.period, amount: amountNum } as unknown as Partial<BudgetInput>;

    try {
      if (budget) {
        await updateBudget.mutateAsync({ id: budget.id, data: payload });
        toast.success("Budget updated");
      } else {
        await createBudget.mutateAsync(payload);
        toast.success("Budget created");
      }
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{budget ? "Edit budget" : "New budget"}</DialogTitle>
          <DialogDescription>Spending against it is calculated automatically from your transactions.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Category</Label>
            <Select value={form.category} onValueChange={(v) => v && setForm((f) => ({ ...f, category: v }))} disabled={!!budget}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {EXPENSE_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Period</Label>
            <Select value={form.period} onValueChange={(v) => v && setForm((f) => ({ ...f, period: v }))} disabled={!!budget}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {BUDGET_PERIODS.filter((p) => p !== "CUSTOM").map((p) => <SelectItem key={p} value={p}>{PERIOD_LABELS[p]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <MoneyInput id="budget-amount" label="Budget amount" value={form.amount} onChange={(v) => setForm((f) => ({ ...f, amount: v }))} required />

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : budget ? "Save changes" : "Create budget"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
