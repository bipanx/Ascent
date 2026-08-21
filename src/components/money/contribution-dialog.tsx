"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MoneyInput } from "./money-input";
import { formatMoney } from "@/lib/money";
import { useAddContribution, type SavingsGoal } from "@/hooks/use-money";

/** Add money toward a savings goal (money spec §13) — updates currentAmount and records history. */
export function ContributionDialog({
  open,
  onOpenChange,
  goal,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goal: SavingsGoal | null;
}) {
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<"CONTRIBUTION" | "WITHDRAWAL">("CONTRIBUTION");
  const [note, setNote] = useState("");
  const addContribution = useAddContribution();

  const key = `${open}:${goal?.id ?? ""}`;
  const [prevKey, setPrevKey] = useState(key);
  if (key !== prevKey) {
    setPrevKey(key);
    if (open) {
      setAmount("");
      setType("CONTRIBUTION");
      setNote("");
    }
  }

  if (!goal) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const amountNum = Number(amount);
    if (!amountNum || amountNum <= 0) {
      toast.error("Enter an amount greater than zero.");
      return;
    }
    try {
      const result = await addContribution.mutateAsync({ goalId: goal!.id, data: { amount: amountNum, type, note: note || undefined } });
      toast.success(
        type === "CONTRIBUTION"
          ? `Added — now ${formatMoney(result.goal.currentAmount, "NPR")} of ${formatMoney(result.goal.targetAmount, "NPR")}.`
          : "Withdrawal recorded."
      );
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{goal.name}</DialogTitle>
          <DialogDescription>
            Currently {formatMoney(goal.currentAmount, "NPR")} of {formatMoney(goal.targetAmount, "NPR")} ({goal.percentComplete}%).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Tabs value={type} onValueChange={(v) => v && setType(v as "CONTRIBUTION" | "WITHDRAWAL")}>
            <TabsList className="w-full">
              <TabsTrigger value="CONTRIBUTION" className="flex-1">Add money</TabsTrigger>
              <TabsTrigger value="WITHDRAWAL" className="flex-1">Withdraw</TabsTrigger>
            </TabsList>
          </Tabs>

          <MoneyInput id="contribution-amount" label="Amount" value={amount} onChange={setAmount} required />

          <div className="space-y-2">
            <Label htmlFor="contribution-note">Note (optional)</Label>
            <Textarea id="contribution-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={addContribution.isPending}>
              {addContribution.isPending ? "Saving..." : type === "CONTRIBUTION" ? "Add" : "Withdraw"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
