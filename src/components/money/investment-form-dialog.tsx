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
import { INVESTMENT_TYPES, type InvestmentInput } from "@/lib/validations/finance";
import { fromMinor } from "@/lib/money";
import { useCreateInvestment, useUpdateInvestment, type Investment } from "@/hooks/use-money";

const TYPE_LABELS: Record<string, string> = {
  STOCK: "Stock",
  MUTUAL_FUND: "Mutual Fund",
  ETF: "ETF",
  BOND: "Bond",
  FIXED_DEPOSIT: "Fixed Deposit",
  GOLD: "Gold",
  REAL_ESTATE: "Real Estate",
  CRYPTO: "Crypto",
  OTHER: "Other",
};

interface FormState {
  name: string;
  type: string;
  amountInvested: string;
  currentValue: string;
  purchaseDate: string;
  units: string;
  notes: string;
}

function defaultState(): FormState {
  return { name: "", type: "STOCK", amountInvested: "", currentValue: "", purchaseDate: "", units: "", notes: "" };
}

function investmentToForm(i: Investment): FormState {
  return {
    name: i.name,
    type: i.type,
    amountInvested: String(fromMinor(i.amountInvested)),
    currentValue: String(fromMinor(i.currentValue)),
    purchaseDate: i.purchaseDate ? i.purchaseDate.slice(0, 10) : "",
    units: i.units !== null ? String(i.units) : "",
    notes: i.notes ?? "",
  };
}

/** Manual tracking record only (money spec §14-16) — never trading, never a brokerage connection. */
export function InvestmentFormDialog({
  open,
  onOpenChange,
  investment,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  investment?: Investment | null;
}) {
  const [form, setForm] = useState<FormState>(defaultState());
  const createInvestment = useCreateInvestment();
  const updateInvestment = useUpdateInvestment();
  const saving = createInvestment.isPending || updateInvestment.isPending;

  const key = `${open}:${investment?.id ?? ""}`;
  const [prevKey, setPrevKey] = useState(key);
  if (key !== prevKey) {
    setPrevKey(key);
    if (open) setForm(investment ? investmentToForm(investment) : defaultState());
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (form.name.trim().length < 1) {
      toast.error("Give this investment a name.");
      return;
    }
    const invested = Number(form.amountInvested);
    const current = Number(form.currentValue);
    if (!invested || invested <= 0 || !current || current < 0) {
      toast.error("Enter valid invested and current value amounts.");
      return;
    }

    const payload = {
      name: form.name.trim(),
      type: form.type,
      amountInvested: invested,
      currentValue: current,
      purchaseDate: form.purchaseDate ? new Date(form.purchaseDate) : null,
      units: form.units ? Number(form.units) : undefined,
      notes: form.notes || undefined,
    } as unknown as Partial<InvestmentInput>;

    try {
      if (investment) {
        await updateInvestment.mutateAsync({ id: investment.id, data: payload });
        toast.success("Investment updated");
      } else {
        await createInvestment.mutateAsync(payload);
        toast.success("Investment added");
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
          <DialogTitle>{investment ? "Edit investment" : "New investment"}</DialogTitle>
          <DialogDescription>A manual record — not a trade, not connected to any brokerage.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="inv-name">Name</Label>
            <Input id="inv-name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Nabil Bank" autoFocus />
          </div>

          <div className="space-y-2">
            <Label>Type</Label>
            <Select value={form.type} onValueChange={(v) => v && setForm((f) => ({ ...f, type: v }))}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {INVESTMENT_TYPES.map((t) => <SelectItem key={t} value={t}>{TYPE_LABELS[t]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <MoneyInput id="inv-invested" label="Amount invested" value={form.amountInvested} onChange={(v) => setForm((f) => ({ ...f, amountInvested: v }))} required />
            <MoneyInput id="inv-current" label="Current value" value={form.currentValue} onChange={(v) => setForm((f) => ({ ...f, currentValue: v }))} required />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="inv-date">Purchase date (optional)</Label>
              <Input id="inv-date" type="date" value={form.purchaseDate} onChange={(e) => setForm((f) => ({ ...f, purchaseDate: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="inv-units">Units (optional)</Label>
              <Input id="inv-units" type="number" min="0" step="0.0001" value={form.units} onChange={(e) => setForm((f) => ({ ...f, units: e.target.value }))} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="inv-notes">Notes (optional)</Label>
            <Textarea id="inv-notes" rows={2} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : investment ? "Save changes" : "Add investment"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
