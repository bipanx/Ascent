"use client";

import { useState } from "react";
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { formatMoney, fromMinor } from "@/lib/money";
import { REPORT_PERIODS } from "@/lib/validations/finance";
import { useFinancialReport } from "@/hooks/use-money";
import { cn } from "@/lib/utils";

const PERIOD_LABELS: Record<string, string> = {
  THIS_WEEK: "This week",
  THIS_MONTH: "This month",
  LAST_MONTH: "Last month",
  THIS_YEAR: "This year",
  CUSTOM: "Custom",
};

const chartTooltipStyle = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  fontSize: 12,
  color: "var(--popover-foreground)",
};

function formatBucketLabel(bucket: string, granularity: string): string {
  if (granularity === "month") {
    const [y, m] = bucket.split("-");
    return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString(undefined, { month: "short", year: "2-digit" });
  }
  return new Date(bucket).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** Financial Reports (money spec §21) — kept readable and mobile-friendly per period selector. */
export function ReportsClient() {
  const [period, setPeriod] = useState("THIS_MONTH");
  const { data, isLoading } = useFinancialReport(period);
  const report = data?.report;

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 md:p-6">
      <PageHeader title="Reports" description="Income, spending, savings, and investments over time." />

      <Select value={period} onValueChange={(v) => v && setPeriod(v)}>
        <SelectTrigger className="w-full sm:w-48"><SelectValue /></SelectTrigger>
        <SelectContent>
          {REPORT_PERIODS.filter((p) => p !== "CUSTOM").map((p) => <SelectItem key={p} value={p}>{PERIOD_LABELS[p]}</SelectItem>)}
        </SelectContent>
      </Select>

      {isLoading || !report ? (
        <div className="space-y-4">
          <Skeleton className="h-64" />
          <Skeleton className="h-48" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label="Income" value={report.totals.income} tone="success" />
            <StatTile label="Expenses" value={report.totals.expenses} />
            <StatTile label="Saved" value={report.totals.saved} tone="success" />
            <StatTile label="Investments" value={report.totals.investmentValue} />
          </div>

          <Card>
            <CardContent className="space-y-3">
              <p className="font-heading text-sm font-semibold">Income vs. expenses</p>
              {report.incomeVsExpenseSeries.length === 0 ? (
                <EmptyState icon="ChartBar" title="No transactions in this period." className="py-8" />
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart
                    data={report.incomeVsExpenseSeries.map((d) => ({
                      label: formatBucketLabel(d.bucket, report.period.granularity),
                      income: fromMinor(d.income),
                      expenses: fromMinor(d.expenses),
                    }))}
                    margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} width={40} />
                    <Tooltip contentStyle={chartTooltipStyle} formatter={(value) => formatMoney(Math.round(Number(value) * 100))} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="income" name="Income" fill="var(--chart-3)" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="expenses" name="Expenses" fill="var(--chart-5)" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3">
              <p className="font-heading text-sm font-semibold">Spending by category</p>
              {report.spendingByCategory.length === 0 ? (
                <EmptyState icon="ChartPie" title="No spending in this period." className="py-8" />
              ) : (
                <div className="space-y-3">
                  {report.spendingByCategory.map((c) => (
                    <div key={c.category} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span>{c.category}</span>
                        <span className="tabular-nums text-muted-foreground">{formatMoney(c.amount, "NPR")} · {c.percentOfTotal}%</span>
                      </div>
                      <Progress value={c.percentOfTotal} className="h-1.5" />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3">
              <p className="font-heading text-sm font-semibold">Savings trend</p>
              {report.savingsTrend.length === 0 ? (
                <EmptyState icon="PiggyBank" title="No contributions in this period." className="py-8" />
              ) : (
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart
                    data={report.savingsTrend.map((d) => ({ label: formatBucketLabel(d.bucket, report.period.granularity), cumulative: fromMinor(d.cumulative) }))}
                    margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} width={40} />
                    <Tooltip contentStyle={chartTooltipStyle} formatter={(value) => formatMoney(Math.round(Number(value) * 100))} />
                    <Line type="monotone" dataKey="cumulative" name="Cumulative saved" stroke="var(--chart-1)" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="font-heading text-sm font-semibold">Investment value</p>
                <p
                  className={cn(
                    "text-sm font-medium",
                    report.investmentValue.returnPercent >= 0 ? "text-success" : "text-destructive"
                  )}
                >
                  {report.investmentValue.returnPercent >= 0 ? "+" : ""}
                  {report.investmentValue.returnPercent}%
                </p>
              </div>
              <p className="text-2xl font-semibold tabular-nums">{formatMoney(report.investmentValue.totalCurrentValue, "NPR")}</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3">
              <p className="font-heading text-sm font-semibold">Budget performance</p>
              {report.budgetPerformance.length === 0 ? (
                <EmptyState icon="Wallet" title="No budgets set up." className="py-8" />
              ) : (
                <div className="space-y-3">
                  {report.budgetPerformance.map((b) => (
                    <div key={b.id} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span>{b.category}</span>
                        <span className="tabular-nums text-muted-foreground">{b.percentUsed}% used</span>
                      </div>
                      <Progress value={Math.min(100, b.percentUsed)} className="h-1.5" />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function StatTile({ label, value, tone }: { label: string; value: number; tone?: "success" }) {
  return (
    <Card>
      <CardContent className="p-3">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={cn("mt-1 text-lg font-semibold tabular-nums", tone === "success" && "text-success")}>{formatMoney(value, "NPR")}</p>
      </CardContent>
    </Card>
  );
}
