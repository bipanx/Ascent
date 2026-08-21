"use client";

import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { DynamicIcon } from "@/components/dynamic-icon";
import { CompletionTrendChart } from "./completion-trend-chart";
import { useProgress, useWeeklyReview } from "@/hooks/use-progress";

export function ProgressClient() {
  const { data, isLoading } = useProgress();
  const { data: reviewData, isLoading: reviewLoading } = useWeeklyReview();

  if (isLoading || !data) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-4 md:p-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 md:p-6">
      <PageHeader title="Progress" description="Your consistency over time — read at a glance." />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Last 30 days</CardTitle>
        </CardHeader>
        <CardContent>
          <CompletionTrendChart data={data.dailyCompletionRate} />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <DynamicIcon name="Gauge" className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <p className="font-heading text-2xl font-bold leading-tight">{data.consistencyScore} / 100</p>
            <p className="text-sm font-medium">Consistency Score</p>
            <p className="text-xs text-muted-foreground">Based on completion rate, streaks, and consistency.</p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <InsightCard icon="Trophy" label="Best habit" value={data.bestHabit?.name ?? "—"} sub={data.bestHabit ? `${data.bestHabit.completionRate}% completion` : undefined} />
        <InsightCard icon="TrendingDown" label="Needs attention" value={data.weakestHabit?.name ?? "—"} sub={data.weakestHabit ? `${data.weakestHabit.completionRate}% completion` : undefined} />
        <InsightCard icon="CalendarCheck" label="Most consistent day" value={data.mostConsistentDay} />
        <InsightCard icon="CircleAlert" label="Most often missed" value={data.mostCommonMissedHabit ?? "—"} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Habit consistency (30 days)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {data.habitTrends.length === 0 && <p className="text-sm text-muted-foreground">No active habits yet.</p>}
          {data.habitTrends.map((h) => (
            <div key={h.habitId}>
              <div className="flex items-center justify-between text-sm">
                <span>{h.name}</span>
                <span className="font-medium">{h.completionRate}%</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div className="h-full bg-primary" style={{ width: `${h.completionRate}%` }} />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Your Week</CardTitle>
        </CardHeader>
        <CardContent>
          {reviewLoading || !reviewData ? (
            <Skeleton className="h-24" />
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <Stat label="Overall consistency" value={`${reviewData.review.overallCompletion}%`} />
                <Stat label="Best streak" value={`${reviewData.review.bestStreak} days`} />
                <Stat label="XP earned" value={`${reviewData.review.xpEarned}`} />
                <Stat label="Weakest habit" value={reviewData.review.weakestHabitRate !== null ? `${reviewData.review.weakestHabitRate}%` : "—"} />
              </div>
              <div className="flex gap-2 rounded-xl bg-ai/10 p-3 text-foreground">
                <DynamicIcon name="Sparkles" className="h-4 w-4 shrink-0 text-ai" />
                <p className="text-sm">{reviewData.review.aiRecommendation}</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function InsightCard({ icon, label, value, sub }: { icon: string; label: string; value: string; sub?: string }) {
  return (
    <Card>
      <CardContent>
        <DynamicIcon name={icon} className="h-4 w-4 text-muted-foreground" />
        <p className="mt-2 text-xs text-muted-foreground">{label}</p>
        <p className="mt-0.5 truncate font-heading text-sm font-semibold">{value}</p>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </CardContent>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-heading text-lg font-semibold">{value}</p>
    </div>
  );
}
