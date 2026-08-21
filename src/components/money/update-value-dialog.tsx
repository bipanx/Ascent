"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MoneyInput } from "./money-input";
import { formatMoney, fromMinor } from "@/lib/money";
import { useUpdateInvestmentValue, type Investment } from "@/hooks/use-money";

/** Manually updates an investment's current value (money spec §18), recording history. */
export function UpdateValueDialog({
  open,
  onOpenChange,
  investment,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  investment: Investment | null;
}) {
  const [value, setValue] = useState("");
  const [note, setNote] = useState("");
  const updateValue = useUpdateInvestmentValue();

  const key = `${open}:${investment?.id ?? ""}`;
  const [prevKey, setPrevKey] = useState(key);
  if (key !== prevKey) {
    setPrevKey(key);
    if (open && investment) {
      setValue(String(fromMinor(investment.currentValue)));
      setNote("");
    }
  }

  if (!investment) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const num = Number(value);
    if (num < 0 || value === "") {
      toast.error("Enter a valid current value.");
      return;
    }
    try {
      const result = await updateValue.mutateAsync({ id: investment!.id, data: { currentValue: num, note: note || undefined } });
      toast.success(`Updated — now worth ${formatMoney(result.investment.currentValue, result.investment.currency)}.`);
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Update value — {investment.name}</DialogTitle>
          <DialogDescription>Currently {formatMoney(investment.currentValue, investment.currency)}, invested {formatMoney(investment.amountInvested, investment.currency)}.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <MoneyInput id="value-update" label="Current value" value={value} onChange={setValue} required />
          <div className="space-y-2">
            <Label htmlFor="value-note">Note (optional)</Label>
            <Textarea id="value-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={updateValue.isPending}>{updateValue.isPending ? "Saving..." : "Update"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
