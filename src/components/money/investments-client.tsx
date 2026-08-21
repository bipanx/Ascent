"use client";

import { useState } from "react";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { DynamicIcon } from "@/components/dynamic-icon";
import { InvestmentCard } from "./investment-card";
import { InvestmentFormDialog } from "./investment-form-dialog";
import { UpdateValueDialog } from "./update-value-dialog";
import { formatMoney } from "@/lib/money";
import { useInvestments, type Investment } from "@/hooks/use-money";
import { cn } from "@/lib/utils";

const TYPE_LABELS: Record<string, string> = {
  STOCK: "Stocks",
  MUTUAL_FUND: "Mutual Funds",
  ETF: "ETFs",
  BOND: "Bonds",
  FIXED_DEPOSIT: "Fixed Deposits",
  GOLD: "Gold",
  REAL_ESTATE: "Real Estate",
  CRYPTO: "Crypto",
  OTHER: "Other",
};

/** Investment Portfolio (money spec §17) — a manual tracking view, never trading, never a real brokerage connection. */
export function InvestmentsClient() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingInvestment, setEditingInvestment] = useState<Investment | null>(null);
  const [valueDialogInvestment, setValueDialogInvestment] = useState<Investment | null>(null);
  const { data, isLoading } = useInvestments();

  function openCreate() {
    setEditingInvestment(null);
    setDialogOpen(true);
  }
  function openEdit(i: Investment) {
    setEditingInvestment(i);
    setDialogOpen(true);
  }

  const investments = data?.investments ?? [];
  const portfolio = data?.portfolio;

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 md:p-6">
      <PageHeader
        title="Investments"
        description="A manual record of what you own — not a trading platform."
        action={
          <Button onClick={openCreate}>
            <DynamicIcon name="Plus" className="h-4 w-4" /> New investment
          </Button>
        }
      />

      {portfolio && investments.length > 0 && (
        <Card>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <p className="text-xs text-muted-foreground">Total invested</p>
                <p className="font-semibold tabular-nums">{formatMoney(portfolio.totalInvested, "NPR")}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Current value</p>
                <p className="font-semibold tabular-nums">{formatMoney(portfolio.totalCurrentValue, "NPR")}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Total gain</p>
                <p className={cn("font-semibold tabular-nums", portfolio.totalGain >= 0 ? "text-success" : "text-destructive")}>
                  {portfolio.totalGain >= 0 ? "+" : ""}
                  {formatMoney(portfolio.totalGain, "NPR")}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Return</p>
                <p className={cn("font-semibold tabular-nums", portfolio.returnPercent >= 0 ? "text-success" : "text-destructive")}>
                  {portfolio.returnPercent >= 0 ? "+" : ""}
                  {portfolio.returnPercent}%
                </p>
              </div>
            </div>
            {portfolio.breakdown.length > 0 && (
              <div className="border-t border-border pt-3">
                <p className="mb-2 text-xs text-muted-foreground">Breakdown</p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  {portfolio.breakdown.map((b) => (
                    <span key={b.type}>
                      {TYPE_LABELS[b.type] ?? b.type} <span className="text-muted-foreground">{b.percentOfPortfolio}%</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
        </div>
      ) : investments.length === 0 ? (
        <EmptyState
          icon="TrendingUp"
          title="No investments recorded yet."
          description="Add a stock, mutual fund, fixed deposit — anything you own — to start tracking its value."
          action={<Button onClick={openCreate} className="mt-2">Add your first investment</Button>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {investments.map((i) => (
            <InvestmentCard key={i.id} investment={i} onEdit={() => openEdit(i)} onUpdateValue={() => setValueDialogInvestment(i)} />
          ))}
        </div>
      )}

      <InvestmentFormDialog open={dialogOpen} onOpenChange={setDialogOpen} investment={editingInvestment} />
      <UpdateValueDialog open={!!valueDialogInvestment} onOpenChange={(o) => !o && setValueDialogInvestment(null)} investment={valueDialogInvestment} />
    </div>
  );
}
