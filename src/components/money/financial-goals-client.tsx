"use client";

import { useState } from "react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { DynamicIcon } from "@/components/dynamic-icon";
import { SavingsGoalCard } from "./savings-goal-card";
import { SavingsGoalFormDialog } from "./savings-goal-form-dialog";
import { ContributionDialog } from "./contribution-dialog";
import { useSavingsGoals, type SavingsGoal } from "@/hooks/use-money";

const PRIORITY_ORDER: Record<string, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };
const PRIORITY_LABELS: Record<string, string> = { HIGH: "High priority", MEDIUM: "Medium priority", LOW: "Low priority" };

/**
 * Goal-management lens over the same SavingsGoal data as the Savings page
 * (money spec §20) — every financial goal (active, completed, or
 * archived), grouped by priority, with target amounts and optional links
 * into the P1 Goals system. See src/components/money/savings-client.tsx
 * for why this isn't a second, duplicate goal model.
 */
export function FinancialGoalsClient() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [contributingGoal, setContributingGoal] = useState<SavingsGoal | null>(null);
  const { data, isLoading } = useSavingsGoals();

  function openCreate() {
    setEditingGoal(null);
    setDialogOpen(true);
  }
  function openEdit(g: SavingsGoal) {
    setEditingGoal(g);
    setDialogOpen(true);
  }

  const goals = [...(data?.goals ?? [])].sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
  const grouped = goals.reduce<Record<string, SavingsGoal[]>>((acc, g) => {
    (acc[g.priority] ??= []).push(g);
    return acc;
  }, {});

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 md:p-6">
      <PageHeader
        title="Financial Goals"
        description="Everything you're working toward financially — emergency fund, a purchase, a target net worth."
        action={
          <Button onClick={openCreate}>
            <DynamicIcon name="Plus" className="h-4 w-4" /> New goal
          </Button>
        }
      />

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
        </div>
      ) : goals.length === 0 ? (
        <EmptyState
          icon="Target"
          title="No financial goals yet."
          description="Save NPR 100,000, build an emergency fund, pay off debt — set a target and track it here."
          action={<Button onClick={openCreate} className="mt-2">Create your first goal</Button>}
        />
      ) : (
        Object.entries(grouped).map(([priority, priorityGoals]) => (
          <div key={priority}>
            <h2 className="mb-3 font-heading text-sm font-semibold text-muted-foreground">{PRIORITY_LABELS[priority]}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {priorityGoals.map((g) => (
                <SavingsGoalCard key={g.id} goal={g} onEdit={() => openEdit(g)} onContribute={() => setContributingGoal(g)} />
              ))}
            </div>
          </div>
        ))
      )}

      <SavingsGoalFormDialog open={dialogOpen} onOpenChange={setDialogOpen} goal={editingGoal} />
      <ContributionDialog open={!!contributingGoal} onOpenChange={(o) => !o && setContributingGoal(null)} goal={contributingGoal} />
    </div>
  );
}
