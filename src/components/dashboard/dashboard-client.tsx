"use client";

import { useState } from "react";
import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { XPBar } from "@/components/gamification/xp-bar";
import { ActionProposalCard } from "@/components/coach/action-proposal-card";
import { StreakCard } from "./streak-card";
import { TodayProgressCard } from "./today-progress-card";
import { TodayHabitItem } from "./today-habit-item";
import { DailyMotivationCard } from "./daily-motivation-card";
import { ManifestationReminderCard } from "./manifestation-reminder-card";
import { AIRecommendationCard } from "./ai-recommendation-card";
import { RecoveryBanner } from "./recovery-banner";
import { PriorityTasksCard } from "./priority-tasks-card";
import { ActiveProgressRow } from "./active-progress-row";
import { MoneyTodayCard } from "./money-today-card";
import { CaptureCard } from "./capture-card";
import { TodayTimeline } from "./today-timeline";
import { useDashboard } from "@/hooks/use-dashboard";
import { useDailyPlan } from "@/hooks/use-ai";

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function DashboardClient() {
  const { data, isLoading } = useDashboard();
  const { data: dailyPlan, isLoading: loadingPlan } = useDailyPlan();
  // Cancel/Change don't invalidate ["dashboard"] the way Confirm does — hide
  // locally the moment either resolves so it doesn't linger until the next
  // natural refetch.
  const [suggestionDismissed, setSuggestionDismissed] = useState(false);

  if (isLoading || !data) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-4 md:p-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  const {
    profile,
    streak,
    todayStats,
    todayHabits,
    recovery,
    hasHabits,
    tasksStats,
    priorityTasks,
    moreTasksCount,
    activeChallenge,
    activeCourse,
    manifestation,
    timeline,
    pendingHabitSuggestion,
  } = data;
  const busyDay = priorityTasks.length + todayHabits.length >= 5;

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 md:p-6">
      <div>
        <h1 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">
          {greeting()}, {profile.displayName.split(" ")[0]} 👋
        </h1>
        {loadingPlan ? (
          <Skeleton className="mt-2 h-4 w-3/4" />
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">
            {dailyPlan?.plan.summary ??
              // Fallback if the AI call is still in flight or failed — the
              // page must never look broken just because a plan didn't
              // generate (spec §54).
              (priorityTasks.length > 0
                ? `You have ${priorityTasks.length + moreTasksCount} priority task${priorityTasks.length + moreTasksCount === 1 ? "" : "s"} today${todayHabits.length ? ` and ${todayHabits.length} habit${todayHabits.length === 1 ? "" : "s"} scheduled.` : "."}${busyDay ? " Your goal today is consistency, not perfection." : ""}`
                : "Ready to make today count?")}
          </p>
        )}
      </div>

      {recovery && <RecoveryBanner recovery={recovery} />}

      <CaptureCard />

      {pendingHabitSuggestion && !suggestionDismissed && (
        <ActionProposalCard action={pendingHabitSuggestion} onResolved={() => setSuggestionDismissed(true)} />
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <TodayProgressCard {...todayStats} />
        <StreakCard current={streak.current} best={streak.best} />
      </div>

      <Card>
        <CardContent>
          <XPBar level={profile.level} xpProgress={profile.xpProgress} />
        </CardContent>
      </Card>

      <DailyMotivationCard />

      {manifestation && <ManifestationReminderCard manifestation={manifestation} />}

      {hasHabits && todayHabits.length > 0 && <AIRecommendationCard habits={todayHabits} />}

      <PriorityTasksCard tasks={priorityTasks} moreCount={moreTasksCount} stats={tasksStats} />

      <ActiveProgressRow challenge={activeChallenge} course={activeCourse} />

      <MoneyTodayCard />

      <div>
        <h2 className="mb-3 font-heading text-lg font-semibold">Today&apos;s Habits</h2>
        {!hasHabits ? (
          <EmptyState
            icon="Sparkles"
            title="Your journey starts with one small habit."
            description="Create your first habit and start building momentum today."
            action={
              <Button render={<Link href="/habits">Create a habit</Link>} className="mt-2" />
            }
          />
        ) : todayHabits.length === 0 ? (
          <EmptyState icon="CalendarCheck" title="Nothing scheduled for today." description="Enjoy the rest day, or add a habit for today." />
        ) : (
          <div className="space-y-2.5">
            {todayHabits.map((habit) => (
              <TodayHabitItem key={habit.id} habit={habit} />
            ))}
          </div>
        )}
      </div>

      <TodayTimeline entries={timeline} />
    </div>
  );
}
