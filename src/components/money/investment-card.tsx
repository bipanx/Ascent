"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DynamicIcon } from "@/components/dynamic-icon";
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
import { formatMoney } from "@/lib/money";
import { useDeleteInvestment, type Investment } from "@/hooks/use-money";
import { cn } from "@/lib/utils";

const TYPE_ICON: Record<string, string> = {
  STOCK: "TrendingUp",
  MUTUAL_FUND: "ChartPie",
  ETF: "ChartBar",
  BOND: "FileText",
  FIXED_DEPOSIT: "Landmark",
  GOLD: "Gem",
  REAL_ESTATE: "Building2",
  CRYPTO: "Bitcoin",
  OTHER: "Wallet",
};

export function InvestmentCard({
  investment,
  onEdit,
  onUpdateValue,
}: {
  investment: Investment;
  onEdit: () => void;
  onUpdateValue: () => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const del = useDeleteInvestment();
  const positive = investment.gain >= 0;

  async function handleDelete() {
    try {
      await del.mutateAsync(investment.id);
      toast.success("Investment removed");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setConfirmDelete(false);
    }
  }

  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
            <DynamicIcon name={TYPE_ICON[investment.type] ?? "Wallet"} className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{investment.name}</p>
            <p className="text-xs text-muted-foreground">{investment.type.replace(/_/g, " ")}</p>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted">
              <DynamicIcon name="EllipsisVertical" className="h-4 w-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onEdit}>
                <DynamicIcon name="Pencil" className="h-4 w-4" /> Edit
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={() => setConfirmDelete(true)}>
                <DynamicIcon name="Trash2" className="h-4 w-4" /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="grid grid-cols-2 gap-2 text-sm">
          <div>
            <p className="text-xs text-muted-foreground">Invested</p>
            <p className="font-medium tabular-nums">{formatMoney(investment.amountInvested, investment.currency)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Current value</p>
            <p className="font-medium tabular-nums">{formatMoney(investment.currentValue, investment.currency)}</p>
          </div>
        </div>

        <div className={cn("flex items-center gap-1.5 text-sm font-medium", positive ? "text-success" : "text-destructive")}>
          <DynamicIcon name={positive ? "TrendingUp" : "TrendingDown"} className="h-4 w-4" />
          {positive ? "+" : ""}
          {formatMoney(investment.gain, investment.currency)} ({positive ? "+" : ""}
          {investment.returnPercent}%)
        </div>

        <Button size="sm" variant="outline" onClick={onUpdateValue} className="w-full">
          <DynamicIcon name="RefreshCw" className="h-3.5 w-3.5" /> Update value
        </Button>
      </CardContent>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove &ldquo;{investment.name}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>This permanently removes it, including its value history. This can&apos;t be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Remove</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
