"use client";

import { useState } from "react";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { DynamicIcon } from "@/components/dynamic-icon";
import { SavingsGoalCard } from "./savings-goal-card";
import { SavingsGoalFormDialog } from "./savings-goal-form-dialog";
import { ContributionDialog } from "./contribution-dialog";
import { formatMoney } from "@/lib/money";
import { useSavingsGoals, type SavingsGoal } from "@/hooks/use-money";

/**
 * Savings tracking (money spec §11-13) — overall balance across goals,
 * plus each goal's own progress and contribution history.
 */
export function SavingsClient() {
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

  // The Savings page is the balance/contribution lens (money spec §11) —
  // active goals only. Completed/archived goals still show on Financial
  // Goals (src/components/money/financial-goals-client.tsx), the
  // goal-management lens over this same data (money spec §20).
  const goals = (data?.goals ?? []).filter((g) => g.status === "ACTIVE");
  const totalSaved = goals.reduce((sum, g) => sum + g.currentAmount, 0);

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 md:p-6">
      <PageHeader
        title="Savings"
        description="Track your savings balance and contributions."
        action={
          <Button onClick={openCreate}>
            <DynamicIcon name="Plus" className="h-4 w-4" /> New goal
          </Button>
        }
      />

      {goals.length > 0 && (
        <Card>
          <CardContent className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">Total saved across goals</p>
            <p className="text-lg font-semibold tabular-nums">{formatMoney(totalSaved, "NPR")}</p>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
        </div>
      ) : goals.length === 0 ? (
        <EmptyState
          icon="PiggyBank"
          title="No savings goals yet."
          description="Create a goal — an emergency fund, a trip, anything — and start adding money toward it."
          action={<Button onClick={openCreate} className="mt-2">Create your first goal</Button>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {goals.map((g) => (
            <SavingsGoalCard key={g.id} goal={g} onEdit={() => openEdit(g)} onContribute={() => setContributingGoal(g)} />
          ))}
        </div>
      )}

      <SavingsGoalFormDialog open={dialogOpen} onOpenChange={setDialogOpen} goal={editingGoal} />
      <ContributionDialog open={!!contributingGoal} onOpenChange={(o) => !o && setContributingGoal(null)} goal={contributingGoal} />
    </div>
  );
}
