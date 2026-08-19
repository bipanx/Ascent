"use client";

import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { DynamicIcon } from "@/components/dynamic-icon";
import { XPBar } from "@/components/gamification/xp-bar";
import { cn } from "@/lib/utils";
import { useRewards } from "@/hooks/use-rewards";

function formatDate(d: string) {
  return new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function RewardsClient() {
  const { data, isLoading } = useRewards();

  if (isLoading || !data) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-4 md:p-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-24" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  const { profile, badges, xpHistory, coinHistory } = data;
  const unlockedCount = badges.filter((b) => b.unlocked).length;

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 md:p-6">
      <PageHeader title="Rewards" description="Your level, coins, and badges — earned through real consistency." />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent>
            <XPBar level={profile.level} xpProgress={profile.xpProgress} />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-coin/20">
              <DynamicIcon name="Coins" className="h-5 w-5 text-coin-foreground" />
            </div>
            <div>
              <p className="font-heading text-xl font-semibold">{profile.coins}</p>
              <p className="text-xs text-muted-foreground">Coins</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
              <DynamicIcon name="Trophy" className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="font-heading text-xl font-semibold">
                {unlockedCount}/{badges.length}
              </p>
              <p className="text-xs text-muted-foreground">Badges unlocked</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div>
        <h2 className="mb-3 font-heading text-lg font-semibold">Badges</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {badges.map((badge) => (
            <div
              key={badge.id}
              className={cn(
                "flex flex-col items-center gap-2 rounded-xl border p-4 text-center",
                badge.unlocked ? "border-coin/40 bg-coin/5" : "border-border bg-muted/30 opacity-60"
              )}
            >
              <div
                className={cn(
                  "flex h-12 w-12 items-center justify-center rounded-full",
                  badge.unlocked ? "bg-coin/20 text-coin-foreground" : "bg-muted text-muted-foreground"
                )}
              >
                <DynamicIcon name={badge.unlocked ? badge.icon : "Lock"} className="h-5 w-5" />
              </div>
              <p className="text-xs font-semibold">{badge.name}</p>
              <p className="text-[11px] text-muted-foreground">{badge.description}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <h2 className="mb-3 font-heading text-lg font-semibold">XP history</h2>
          <div className="space-y-1.5">
            {xpHistory.length === 0 && <p className="text-sm text-muted-foreground">No XP earned yet.</p>}
            {xpHistory.map((tx) => (
              <div key={tx.id} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
                <span className="truncate text-muted-foreground">{tx.reason}</span>
                <span className="shrink-0 font-medium text-xp">
                  +{tx.amount} · {formatDate(tx.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h2 className="mb-3 font-heading text-lg font-semibold">Coin history</h2>
          <div className="space-y-1.5">
            {coinHistory.length === 0 && <p className="text-sm text-muted-foreground">No coins earned yet.</p>}
            {coinHistory.map((tx) => (
              <div key={tx.id} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
                <span className="truncate text-muted-foreground">{tx.reason}</span>
                <span className="shrink-0 font-medium text-coin-foreground">
                  +{tx.amount} · {formatDate(tx.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
