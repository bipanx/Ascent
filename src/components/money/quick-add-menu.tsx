"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DynamicIcon } from "@/components/dynamic-icon";
import { TransactionFormDialog } from "./transaction-form-dialog";
import { SavingsGoalFormDialog } from "./savings-goal-form-dialog";
import { ContributionDialog } from "./contribution-dialog";
import { InvestmentFormDialog } from "./investment-form-dialog";
import { useSavingsGoals } from "@/hooks/use-money";

type QuickAction = "EXPENSE" | "INCOME" | "SAVINGS" | "INVESTMENT" | null;

/**
 * "+Expense / +Income / +Savings / +Investment" fast entry (money spec
 * §6/§35) — the mobile-first shortcut so logging a transaction never
 * requires digging through the Money nav. Reused on the Overview page and
 * the dashboard's compact Money card.
 */
export function QuickAddMenu() {
  const [active, setActive] = useState<QuickAction>(null);
  const { data: goalsData } = useSavingsGoals();
  const activeGoals = (goalsData?.goals ?? []).filter((g) => g.status === "ACTIVE");
  const topGoal = activeGoals[0] ?? null;

  return (
    <>
      <div className="grid grid-cols-4 gap-2">
        <Button variant="outline" size="sm" onClick={() => setActive("EXPENSE")} className="flex-col h-auto gap-1.5 py-3">
          <DynamicIcon name="BanknoteArrowDown" className="h-4 w-4" />
          <span className="text-xs">Expense</span>
        </Button>
        <Button variant="outline" size="sm" onClick={() => setActive("INCOME")} className="flex-col h-auto gap-1.5 py-3">
          <DynamicIcon name="BanknoteArrowUp" className="h-4 w-4" />
          <span className="text-xs">Income</span>
        </Button>
        <Button variant="outline" size="sm" onClick={() => setActive("SAVINGS")} className="flex-col h-auto gap-1.5 py-3">
          <DynamicIcon name="PiggyBank" className="h-4 w-4" />
          <span className="text-xs">Savings</span>
        </Button>
        <Button variant="outline" size="sm" onClick={() => setActive("INVESTMENT")} className="flex-col h-auto gap-1.5 py-3">
          <DynamicIcon name="TrendingUp" className="h-4 w-4" />
          <span className="text-xs">Invest</span>
        </Button>
      </div>

      <TransactionFormDialog open={active === "EXPENSE"} onOpenChange={(o) => setActive(o ? "EXPENSE" : null)} defaultType="EXPENSE" />
      <TransactionFormDialog open={active === "INCOME"} onOpenChange={(o) => setActive(o ? "INCOME" : null)} defaultType="INCOME" />
      <InvestmentFormDialog open={active === "INVESTMENT"} onOpenChange={(o) => setActive(o ? "INVESTMENT" : null)} />

      {/* Savings: contribute to the top active goal if one exists, otherwise create the first one. */}
      {topGoal ? (
        <ContributionDialog open={active === "SAVINGS"} onOpenChange={(o) => setActive(o ? "SAVINGS" : null)} goal={topGoal} />
      ) : (
        <SavingsGoalFormDialog open={active === "SAVINGS"} onOpenChange={(o) => setActive(o ? "SAVINGS" : null)} />
      )}
    </>
  );
}
