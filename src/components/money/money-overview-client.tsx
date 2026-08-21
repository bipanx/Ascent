"use client";

import { useState } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { DynamicIcon } from "@/components/dynamic-icon";
import { QuickAddMenu } from "./quick-add-menu";
import { NetWorthItemDialog } from "./net-worth-item-dialog";
import { formatMoney } from "@/lib/money";
import { useFinancialOverview, useMonthlyFinancialReview } from "@/hooks/use-money";
import { cn } from "@/lib/utils";

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function MoneyOverviewClient() {
  const { data, isLoading } = useFinancialOverview();
  const { data: reviewData } = useMonthlyFinancialReview();
  const [netWorthDialogOpen, setNetWorthDialogOpen] = useState(false);

  if (isLoading || !data) {
    return (
      <div className="mx-auto max-w-4xl space-y-6 p-4 md:p-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-3 sm:grid-cols-4">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
        <Skeleton className="h-40" />
      </div>
    );
  }

  const { overview, netWorth } = data;

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 md:p-6">
      <div>
        <h1 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">Your Money</h1>
        <p className="mt-1 text-sm text-muted-foreground">{greeting()} 👋 — here&apos;s your snapshot this month.</p>
      </div>

      <QuickAddMenu />

      {reviewData?.review && (
        <Card className="border-ai/20 bg-ai/5">
          <CardContent className="flex gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ai/15 text-ai">
              <DynamicIcon name="Sparkles" className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted-foreground">✨ Monthly review</p>
              <p className="mt-1 text-sm">{reviewData.review.aiSummary}</p>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile icon="ArrowDownLeft" label="Income this month" value={overview.incomeThisMonth} tone="success" />
        <StatTile icon="Receipt" label="Spent this month" value={overview.spentThisMonth} />
        <StatTile icon="PiggyBank" label="Saved" value={overview.savedThisMonth} tone="success" />
        <StatTile icon="TrendingUp" label="Invested" value={overview.investedTotal} />
      </div>

      <Card>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="font-heading text-sm font-semibold">Budget</p>
            <Link href="/money/budget" className="text-xs text-primary hover:underline">View budget</Link>
          </div>
          {overview.budget.total > 0 ? (
            <>
              <Progress value={Math.min(100, overview.budget.percentUsed)} className="h-2" />
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{formatMoney(overview.budget.spent, "NPR")} / {formatMoney(overview.budget.total, "NPR")}</span>
                <span>{overview.budget.percentUsed}% used</span>
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">No budgets set up yet. <Link href="/money/budget" className="text-primary hover:underline">Create one</Link>.</p>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="font-heading text-sm font-semibold">Savings goal</p>
              <Link href="/money/savings" className="text-xs text-primary hover:underline">View savings</Link>
            </div>
            {overview.topSavingsGoal ? (
              <>
                <p className="text-sm font-medium">{overview.topSavingsGoal.name}</p>
                <Progress value={overview.topSavingsGoal.percentComplete} className="h-2" />
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{formatMoney(overview.topSavingsGoal.currentAmount, "NPR")} / {formatMoney(overview.topSavingsGoal.targetAmount, "NPR")}</span>
                  <span>{overview.topSavingsGoal.percentComplete}%</span>
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">No active savings goal yet.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="font-heading text-sm font-semibold">Investment value</p>
              <Link href="/money/investments" className="text-xs text-primary hover:underline">View investments</Link>
            </div>
            <p className="text-2xl font-semibold tabular-nums">{formatMoney(overview.investmentValue, "NPR")}</p>
            {overview.investmentValue > 0 && (
              <p className={overview.investmentReturnPercent >= 0 ? "text-xs text-success" : "text-xs text-destructive"}>
                {overview.investmentReturnPercent >= 0 ? "+" : ""}
                {overview.investmentReturnPercent}% overall return
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="space-y-3">
          <p className="font-heading text-sm font-semibold">Top spending</p>
          {overview.topSpending.length === 0 ? (
            <EmptyState icon="Receipt" title="No spending recorded yet." className="py-8" />
          ) : (
            <div className="space-y-2">
              {overview.topSpending.map((c) => (
                <div key={c.category} className="flex items-center justify-between text-sm">
                  <span>{c.category}</span>
                  <span className="tabular-nums text-muted-foreground">{formatMoney(c.amount, "NPR")}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="font-heading text-sm font-semibold">Net worth</p>
            <Button size="sm" variant="outline" onClick={() => setNetWorthDialogOpen(true)}>
              <DynamicIcon name="Plus" className="h-3.5 w-3.5" /> Add
            </Button>
          </div>
          <p className="text-2xl font-semibold tabular-nums">{formatMoney(netWorth.netWorth, "NPR")}</p>
          <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
            <span>Savings {formatMoney(netWorth.savingsTotal, "NPR")}</span>
            <span>Investments {formatMoney(netWorth.investmentsTotal, "NPR")}</span>
            <span>Other assets {formatMoney(netWorth.manualAssetsTotal, "NPR")}</span>
            <span>Liabilities {formatMoney(netWorth.totalLiabilities, "NPR")}</span>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <Button variant="outline" render={<Link href="/money/transactions">Transactions</Link>} />
        <Button variant="outline" render={<Link href="/money/reports">Reports</Link>} />
      </div>

      <NetWorthItemDialog open={netWorthDialogOpen} onOpenChange={setNetWorthDialogOpen} />
    </div>
  );
}

function StatTile({
  icon,
  label,
  value,
  tone,
}: {
  icon: string;
  label: string;
  value: number;
  tone?: "success";
}) {
  return (
    <Card>
      <CardContent className="space-y-2 p-3">
        <div
          className={cn(
            "flex h-8 w-8 items-center justify-center rounded-lg",
            tone === "success" ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"
          )}
        >
          <DynamicIcon name={icon} className="h-4 w-4" />
        </div>
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className={cn("mt-0.5 text-lg font-semibold tabular-nums", tone === "success" && "text-success")}>{formatMoney(value, "NPR")}</p>
        </div>
      </CardContent>
    </Card>
  );
}
