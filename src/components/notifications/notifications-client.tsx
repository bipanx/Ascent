"use client";

import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { DynamicIcon } from "@/components/dynamic-icon";
import { cn } from "@/lib/utils";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from "@/hooks/use-notifications";

const TYPE_ICON: Record<string, string> = {
  HABIT_REMINDER: "ListChecks",
  STREAK_REMINDER: "Flame",
  CHALLENGE_REMINDER: "Swords",
  COURSE_REMINDER: "GraduationCap",
  AI_MOTIVATION: "Sparkles",
  COMMUNITY_INTERACTION: "Users",
  ACHIEVEMENT: "Trophy",
  WEEKLY_REVIEW: "LineChart",
};

function timeAgo(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function NotificationsClient() {
  const { data, isLoading } = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4 md:p-6">
      <PageHeader
        title="Notifications"
        description="Habit reminders, achievements, and community activity."
        action={
          data && data.unreadCount > 0 ? (
            <Button variant="outline" size="sm" onClick={() => markAllRead.mutate()}>
              Mark all read
            </Button>
          ) : undefined
        }
      />

      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      ) : !data?.notifications.length ? (
        <EmptyState icon="Bell" title="Nothing here yet." description="Habit reminders and community activity will show up here." />
      ) : (
        <div className="space-y-2">
          {data.notifications.map((n) => {
            const content = (
              <div
                className={cn(
                  "flex gap-3 rounded-xl border border-border p-3.5",
                  !n.isRead && "border-primary/30 bg-primary/5"
                )}
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <DynamicIcon name={TYPE_ICON[n.type] ?? "Bell"} className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium">{n.title}</p>
                    {!n.isRead && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />}
                  </div>
                  <p className="mt-0.5 text-sm text-muted-foreground">{n.body}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{timeAgo(n.createdAt)}</p>
                </div>
              </div>
            );
            const onClick = () => !n.isRead && markRead.mutate(n.id);
            return n.link ? (
              <Link key={n.id} href={n.link} onClick={onClick}>
                {content}
              </Link>
            ) : (
              <div key={n.id} onClick={onClick}>
                {content}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
