"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MoneyInput } from "./money-input";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, PAYMENT_METHODS, type TransactionInput } from "@/lib/validations/finance";
import { fromMinor } from "@/lib/money";
import { useCreateTransaction, useUpdateTransaction, type FinancialTransaction } from "@/hooks/use-money";

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: "Cash",
  CARD: "Card",
  BANK_TRANSFER: "Bank transfer",
  MOBILE_WALLET: "Mobile wallet",
  OTHER: "Other",
};

interface FormState {
  type: "EXPENSE" | "INCOME";
  amount: string;
  category: string;
  description: string;
  date: string;
  paymentMethod: string;
  notes: string;
  isRecurring: boolean;
}

const NONE = "__none__";

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function defaultState(type: "EXPENSE" | "INCOME"): FormState {
  return {
    type,
    amount: "",
    category: type === "EXPENSE" ? EXPENSE_CATEGORIES[0] : INCOME_CATEGORIES[0],
    description: "",
    date: todayStr(),
    paymentMethod: NONE,
    notes: "",
    isRecurring: false,
  };
}

function transactionToForm(t: FinancialTransaction): FormState {
  return {
    type: t.type,
    amount: String(fromMinor(t.amount)),
    category: t.category,
    description: t.description ?? "",
    date: t.date.slice(0, 10),
    paymentMethod: t.paymentMethod ?? NONE,
    notes: t.notes ?? "",
    isRecurring: t.isRecurring,
  };
}

/** Quick expense/income entry (money spec §6-7) — one dialog, a type toggle up top. */
export function TransactionFormDialog({
  open,
  onOpenChange,
  transaction,
  defaultType = "EXPENSE",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction?: FinancialTransaction | null;
  defaultType?: "EXPENSE" | "INCOME";
}) {
  const [form, setForm] = useState<FormState>(defaultState(defaultType));
  const createTransaction = useCreateTransaction();
  const updateTransaction = useUpdateTransaction();
  const saving = createTransaction.isPending || updateTransaction.isPending;

  const key = `${open}:${transaction?.id ?? ""}:${defaultType}`;
  const [prevKey, setPrevKey] = useState(key);
  if (key !== prevKey) {
    setPrevKey(key);
    if (open) setForm(transaction ? transactionToForm(transaction) : defaultState(defaultType));
  }

  const categories = form.type === "EXPENSE" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const amountNum = Number(form.amount);
    if (!amountNum || amountNum <= 0) {
      toast.error("Enter an amount greater than zero.");
      return;
    }

    const payload = {
      type: form.type,
      amount: amountNum,
      category: form.category,
      description: form.description || undefined,
      date: new Date(form.date),
      paymentMethod: form.paymentMethod === NONE ? undefined : form.paymentMethod,
      notes: form.notes || undefined,
      isRecurring: form.isRecurring,
    } as unknown as Partial<TransactionInput>;

    try {
      if (transaction) {
        await updateTransaction.mutateAsync({ id: transaction.id, data: payload });
        toast.success("Transaction updated");
      } else {
        await createTransaction.mutateAsync(payload);
        toast.success(form.type === "EXPENSE" ? "Expense added" : "Income added");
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
          <DialogTitle>{transaction ? "Edit transaction" : form.type === "EXPENSE" ? "Add expense" : "Add income"}</DialogTitle>
          <DialogDescription>Real transaction, saved to your Money records.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!transaction && (
            <Tabs value={form.type} onValueChange={(v) => v && setForm((f) => ({ ...f, type: v as "EXPENSE" | "INCOME", category: v === "EXPENSE" ? EXPENSE_CATEGORIES[0] : INCOME_CATEGORIES[0] }))}>
              <TabsList className="w-full">
                <TabsTrigger value="EXPENSE" className="flex-1">Expense</TabsTrigger>
                <TabsTrigger value="INCOME" className="flex-1">Income</TabsTrigger>
              </TabsList>
            </Tabs>
          )}

          <MoneyInput id="txn-amount" label="Amount" value={form.amount} onChange={(v) => setForm((f) => ({ ...f, amount: v }))} required />

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={form.category} onValueChange={(v) => v && setForm((f) => ({ ...f, category: v }))}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="txn-date">Date</Label>
              <Input id="txn-date" type="date" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="txn-description">Description</Label>
            <Input
              id="txn-description"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder={form.type === "EXPENSE" ? "e.g. Lunch" : "e.g. August salary"}
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label>Payment method (optional)</Label>
            <Select value={form.paymentMethod} onValueChange={(v) => v && setForm((f) => ({ ...f, paymentMethod: v }))}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Not specified</SelectItem>
                {PAYMENT_METHODS.map((m) => <SelectItem key={m} value={m}>{PAYMENT_METHOD_LABELS[m]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="txn-notes">Notes (optional)</Label>
            <Textarea id="txn-notes" rows={2} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : transaction ? "Save changes" : "Save"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
