"use client";

import { useState } from "react";
import { toast } from "sonner";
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
import { useDeleteTransaction, type FinancialTransaction } from "@/hooks/use-money";
import { cn } from "@/lib/utils";

const CATEGORY_ICON: Record<string, string> = {
  Food: "UtensilsCrossed",
  Transport: "Car",
  Housing: "House",
  Bills: "Receipt",
  Shopping: "ShoppingBag",
  Education: "BookOpen",
  Health: "HeartPulse",
  Entertainment: "Popcorn",
  Travel: "Plane",
  Family: "Users",
  Subscriptions: "RefreshCw",
  Personal: "User",
  Salary: "Banknote",
  Freelance: "Laptop",
  Business: "Briefcase",
  Bonus: "Gift",
  "Investment Income": "TrendingUp",
  Gift: "Gift",
  Other: "Wallet",
};

export function TransactionCard({ transaction, onEdit }: { transaction: FinancialTransaction; onEdit: () => void }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const del = useDeleteTransaction();
  const isExpense = transaction.type === "EXPENSE";

  async function handleDelete() {
    try {
      await del.mutateAsync(transaction.id);
      toast.success("Transaction deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setConfirmDelete(false);
    }
  }

  return (
    <div className="flex items-center gap-3 rounded-xl border border-border p-4">
      <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-lg", isExpense ? "bg-muted" : "bg-success/10")}>
        <DynamicIcon name={CATEGORY_ICON[transaction.category] ?? "Wallet"} className={cn("h-5 w-5", !isExpense && "text-success")} />
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{transaction.description || transaction.category}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
          <span>{transaction.category}</span>
          <span>·</span>
          <span>{new Date(transaction.date).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
          {transaction.isRecurring && (
            <>
              <span>·</span>
              <span className="inline-flex items-center gap-0.5"><DynamicIcon name="Repeat" className="h-3 w-3" /> Recurring</span>
            </>
          )}
        </div>
      </div>

      <p className={cn("shrink-0 text-sm font-semibold tabular-nums", isExpense ? "text-foreground" : "text-success")}>
        {isExpense ? "−" : "+"}
        {formatMoney(transaction.amount, transaction.currency)}
      </p>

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

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this transaction?</AlertDialogTitle>
            <AlertDialogDescription>This permanently removes it, including from your budget and reports. This can&apos;t be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
