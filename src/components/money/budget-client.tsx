"use client";

import { useState } from "react";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { DynamicIcon } from "@/components/dynamic-icon";
import { BudgetCard } from "./budget-card";
import { BudgetFormDialog } from "./budget-form-dialog";
import { formatMoney } from "@/lib/money";
import { useBudgets, type BudgetStatus } from "@/hooks/use-money";

/** Budget system (money spec §9-10) — spending against each budget is always computed live. */
export function BudgetClient() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<BudgetStatus | null>(null);
  const { data, isLoading } = useBudgets();

  function openCreate() {
    setEditingBudget(null);
    setDialogOpen(true);
  }
  function openEdit(b: BudgetStatus) {
    setEditingBudget(b);
    setDialogOpen(true);
  }

  const budgets = data?.budgets ?? [];
  const totalBudget = budgets.reduce((sum, b) => sum + b.amount, 0);
  const totalSpent = budgets.reduce((sum, b) => sum + b.spent, 0);

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-6">
      <PageHeader
        title="Budget"
        description="Set what you plan to spend by category, tracked automatically."
        action={
          <Button onClick={openCreate}>
            <DynamicIcon name="Plus" className="h-4 w-4" /> New budget
          </Button>
        }
      />

      {budgets.length > 0 && (
        <Card>
          <CardContent className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">Total monthly budget</p>
            <p className="text-lg font-semibold tabular-nums">
              {formatMoney(totalSpent, "NPR")} / {formatMoney(totalBudget, "NPR")}
            </p>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      ) : budgets.length === 0 ? (
        <EmptyState
          icon="PiggyBank"
          title="No budgets yet."
          description="Set a monthly budget for a category to start tracking against it."
          action={<Button onClick={openCreate} className="mt-2">Create your first budget</Button>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {budgets.map((b) => (
            <BudgetCard key={b.id} budget={b} onEdit={() => openEdit(b)} />
          ))}
        </div>
      )}

      <BudgetFormDialog open={dialogOpen} onOpenChange={setDialogOpen} budget={editingBudget} />
    </div>
  );
}
