"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MoneyInput } from "./money-input";
import { ASSET_TYPES, LIABILITY_TYPES } from "@/lib/validations/finance";
import { useCreateAsset, useCreateLiability } from "@/hooks/use-money";

const ASSET_TYPE_LABELS: Record<string, string> = { CASH: "Cash", PROPERTY: "Property", OTHER: "Other" };
const LIABILITY_TYPE_LABELS: Record<string, string> = { LOAN: "Loan", CREDIT_CARD: "Credit Card", OTHER: "Other" };

/**
 * Manual Net Worth line items (money spec §19) for things not already
 * tracked elsewhere — Savings and Investments are summed automatically
 * (src/lib/finance/net-worth.ts), so this only ever covers cash/property
 * (Asset) or loans/credit cards (Liability).
 */
export function NetWorthItemDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [kind, setKind] = useState<"ASSET" | "LIABILITY">("ASSET");
  const [name, setName] = useState("");
  const [type, setType] = useState("CASH");
  const [value, setValue] = useState("");
  const createAsset = useCreateAsset();
  const createLiability = useCreateLiability();
  const saving = createAsset.isPending || createLiability.isPending;

  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setKind("ASSET");
      setName("");
      setType("CASH");
      setValue("");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 1) {
      toast.error("Give this a name.");
      return;
    }
    const num = Number(value);
    if (!num || num <= 0) {
      toast.error("Enter an amount greater than zero.");
      return;
    }
    try {
      if (kind === "ASSET") {
        await createAsset.mutateAsync({ name: name.trim(), type: type as (typeof ASSET_TYPES)[number], value: num });
      } else {
        await createLiability.mutateAsync({ name: name.trim(), type: type as (typeof LIABILITY_TYPES)[number], balance: num });
      }
      toast.success(kind === "ASSET" ? "Asset added" : "Liability added");
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  const types = kind === "ASSET" ? ASSET_TYPES : LIABILITY_TYPES;
  const typeLabels = kind === "ASSET" ? ASSET_TYPE_LABELS : LIABILITY_TYPE_LABELS;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Add to net worth</DialogTitle>
          <DialogDescription>Only for things not already tracked in Savings or Investments.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Tabs
            value={kind}
            onValueChange={(v) => {
              if (!v) return;
              setKind(v as "ASSET" | "LIABILITY");
              setType(v === "ASSET" ? "CASH" : "LOAN");
            }}
          >
            <TabsList className="w-full">
              <TabsTrigger value="ASSET" className="flex-1">Asset</TabsTrigger>
              <TabsTrigger value="LIABILITY" className="flex-1">Liability</TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="space-y-2">
            <Label htmlFor="nw-name">Name</Label>
            <Input id="nw-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === "ASSET" ? "e.g. Cash on hand" : "e.g. Car loan"} autoFocus />
          </div>

          <div className="space-y-2">
            <Label>Type</Label>
            <Select value={type} onValueChange={(v) => v && setType(v)}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {types.map((t) => <SelectItem key={t} value={t}>{typeLabels[t]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <MoneyInput id="nw-value" label={kind === "ASSET" ? "Value" : "Balance owed"} value={value} onChange={setValue} required />

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Add"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
