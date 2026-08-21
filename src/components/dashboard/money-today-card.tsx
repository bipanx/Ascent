"use client";

import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DynamicIcon } from "@/components/dynamic-icon";
import { formatMoney } from "@/lib/money";
import { useFinancialOverview } from "@/hooks/use-money";

/**
 * Compact Money summary on the Today page (money spec §36) — deliberately
 * small; the full picture lives at /money. No XP/coins referenced here
 * (money spec §34 — money tracking stays outside the core reward economy).
 */
export function MoneyTodayCard() {
  const { data, isLoading } = useFinancialOverview();

  if (isLoading) return <Skeleton className="h-32" />;
  if (!data) return null;

  const { overview } = data;
  // Nothing recorded yet at all — skip the card rather than show an empty shell (spec §54-style graceful empty state).
  if (overview.spentThisMonth === 0 && overview.incomeThisMonth === 0 && overview.savedThisMonth === 0 && overview.investedTotal === 0) {
    return null;
  }

  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="font-heading text-sm font-semibold">Money this month</p>
          <DynamicIcon name="Wallet" className="h-4 w-4 text-muted-foreground" />
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div>
            <p className="text-xs text-muted-foreground">Spent</p>
            <p className="font-medium tabular-nums">{formatMoney(overview.spentThisMonth, "NPR")}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Budget</p>
            <p className="font-medium tabular-nums">{overview.budget.total > 0 ? formatMoney(overview.budget.total, "NPR") : "—"}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Saved</p>
            <p className="font-medium tabular-nums text-success">{formatMoney(overview.savedThisMonth, "NPR")}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Investments</p>
            <p className="font-medium tabular-nums">{formatMoney(overview.investedTotal, "NPR")}</p>
          </div>
        </div>

        <Button size="sm" variant="outline" render={<Link href="/money">View Money</Link>} className="w-full" />
      </CardContent>
    </Card>
  );
}
