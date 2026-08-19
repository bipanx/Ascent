"use client";

import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DynamicIcon } from "@/components/dynamic-icon";
import { celebrateCompletion } from "@/lib/celebrate";
import { useCompleteHabit, type DashboardHabit } from "@/hooks/use-dashboard";

/**
 * Behavior-based recommendation (spec §6): surfaces the next incomplete
 * habit that has a reminder time set, using the user's own data rather
 * than an extra AI call — "you normally do X around this time" only means
 * something when it's grounded in a real reminder the user configured.
 */
export function AIRecommendationCard({ habits }: { habits: DashboardHabit[] }) {
  const completeHabit = useCompleteHabit();
  const incomplete = habits.filter((h) => !h.completedToday);
  const target = incomplete.find((h) => h.reminderTime) ?? incomplete[0];

  if (!target) return null;

  async function handleStart() {
    try {
      const result = await completeHabit.mutateAsync(target!.id);
      celebrateCompletion(result);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't complete this habit.");
    }
  }

  return (
    <Card>
      <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
          <DynamicIcon name="Lightbulb" className="h-4 w-4" />
        </div>
        <p className="min-w-0 flex-1 text-sm">
          {target.reminderTime ? (
            <>
              You usually complete <span className="font-medium">{target.name}</span> around {target.reminderTime}.
              You haven&apos;t completed it yet today.
            </>
          ) : (
            <>
              <span className="font-medium">{target.name}</span> is still open for today.
            </>
          )}
        </p>
        <Button size="sm" onClick={handleStart} disabled={completeHabit.isPending} className="shrink-0">
          Start {target.name}
        </Button>
      </CardContent>
    </Card>
  );
}
