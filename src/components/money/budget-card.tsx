"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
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
import { useDeleteBudget, type BudgetStatus } from "@/hooks/use-money";
import { cn } from "@/lib/utils";

/** Neutral language throughout (money spec §10) — never "failed"/"over your limit" framing. */
function statusTone(percentUsed: number): string {
  if (percentUsed >= 100) return "text-destructive";
  if (percentUsed >= 80) return "text-streak";
  return "text-success";
}

export function BudgetCard({ budget, onEdit }: { budget: BudgetStatus; onEdit: () => void }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const del = useDeleteBudget();

  async function handleDelete() {
    try {
      await del.mutateAsync(budget.id);
      toast.success("Budget removed");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setConfirmDelete(false);
    }
  }

  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-medium">{budget.category}</p>
            <p className="text-xs text-muted-foreground">{budget.period === "MONTHLY" ? "Monthly" : budget.period === "WEEKLY" ? "Weekly" : "Custom period"}</p>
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

        <Progress value={Math.min(100, budget.percentUsed)} className="h-2" />

        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">
            {formatMoney(budget.spent, "NPR")} / {formatMoney(budget.amount, "NPR")}
          </span>
          <span className={cn("font-medium", statusTone(budget.percentUsed))}>{budget.percentUsed}% used</span>
        </div>

        <p className="text-xs text-muted-foreground">
          {budget.remaining >= 0
            ? `${formatMoney(budget.remaining, "NPR")} remaining.`
            : `You've spent ${formatMoney(-budget.remaining, "NPR")} above this month's ${budget.category} budget.`}
        </p>
      </CardContent>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this budget?</AlertDialogTitle>
            <AlertDialogDescription>This only removes the budget — your transactions stay recorded. This can&apos;t be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
