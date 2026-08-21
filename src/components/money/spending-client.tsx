"use client";

import { useState } from "react";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { DynamicIcon } from "@/components/dynamic-icon";
import { TransactionCard } from "./transaction-card";
import { TransactionFormDialog } from "./transaction-form-dialog";
import { formatMoney } from "@/lib/money";
import { useFinancialReport, useTransactions, type FinancialTransaction } from "@/hooks/use-money";

/** Complete spending tracker (money spec §5) — category breakdown plus the recent expense list. */
export function SpendingClient() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<FinancialTransaction | null>(null);
  const { data: reportData, isLoading: reportLoading } = useFinancialReport("THIS_MONTH");
  const { data: txnData, isLoading: txnLoading } = useTransactions({ type: "EXPENSE" });

  function openCreate() {
    setEditingTransaction(null);
    setDialogOpen(true);
  }
  function openEdit(t: FinancialTransaction) {
    setEditingTransaction(t);
    setDialogOpen(true);
  }

  const spendingByCategory = reportData?.report.spendingByCategory ?? [];
  const transactions = txnData?.transactions ?? [];

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-6">
      <PageHeader
        title="Spending"
        description="Where your money goes this month."
        action={
          <Button onClick={openCreate}>
            <DynamicIcon name="Plus" className="h-4 w-4" /> Add expense
          </Button>
        }
      />

      <Card>
        <CardContent className="space-y-3">
          <p className="font-heading text-sm font-semibold">This month by category</p>
          {reportLoading ? (
            <Skeleton className="h-32" />
          ) : spendingByCategory.length === 0 ? (
            <EmptyState icon="ChartPie" title="No expenses recorded this month." className="py-8" />
          ) : (
            <div className="space-y-3">
              {spendingByCategory.map((c) => (
                <div key={c.category} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span>{c.category}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {formatMoney(c.amount, "NPR")} · {c.percentOfTotal}%
                    </span>
                  </div>
                  <Progress value={c.percentOfTotal} className="h-1.5" />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div>
        <h2 className="mb-3 font-heading text-lg font-semibold">Recent expenses</h2>
        {txnLoading ? (
          <div className="space-y-2.5">
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
          </div>
        ) : transactions.length === 0 ? (
          <EmptyState
            icon="Receipt"
            title="No spending recorded yet."
            description="Start tracking your money to understand where it goes."
            action={<Button onClick={openCreate} className="mt-2">Add expense</Button>}
          />
        ) : (
          <div className="space-y-2.5">
            {transactions.map((t) => (
              <TransactionCard key={t.id} transaction={t} onEdit={() => openEdit(t)} />
            ))}
          </div>
        )}
      </div>

      <TransactionFormDialog open={dialogOpen} onOpenChange={setDialogOpen} transaction={editingTransaction} defaultType="EXPENSE" />
    </div>
  );
}
