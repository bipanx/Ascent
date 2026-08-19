"use client";

import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { XPBar } from "@/components/gamification/xp-bar";
import { StreakCard } from "./streak-card";
import { TodayProgressCard } from "./today-progress-card";
import { TodayHabitItem } from "./today-habit-item";
import { DailyMotivationCard } from "./daily-motivation-card";
import { AIRecommendationCard } from "./ai-recommendation-card";
import { RecoveryBanner } from "./recovery-banner";
import { useDashboard } from "@/hooks/use-dashboard";

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function DashboardClient() {
  const { data, isLoading } = useDashboard();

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

  const { profile, streak, todayStats, todayHabits, recovery, hasHabits } = data;

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 md:p-6">
      <div>
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          {greeting()}, {profile.displayName.split(" ")[0]} 👋
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">Ready to make today count?</p>
      </div>

      {recovery && <RecoveryBanner recovery={recovery} />}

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

      {hasHabits && todayHabits.length > 0 && <AIRecommendationCard habits={todayHabits} />}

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
    </div>
  );
}
