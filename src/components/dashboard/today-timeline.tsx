import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/empty-state";
import { DynamicIcon } from "@/components/dynamic-icon";
import type { TimelineEntry } from "@/hooks/use-dashboard";

/**
 * Chronological "today so far" view — reads (never duplicates) whatever
 * Habits/Tasks/Money/AI Daily Capture already recorded (src/lib/timeline.ts
 * does the merge server-side); this is a pure display of existing data.
 */
export function TodayTimeline({ entries }: { entries: TimelineEntry[] }) {
  return (
    <div>
      <h2 className="mb-3 font-heading text-lg font-semibold">Today&apos;s Timeline</h2>
      {entries.length === 0 ? (
        <EmptyState icon="CalendarClock" title="Nothing logged yet." description="Complete a habit, log a task, or tell Ascent about your day." />
      ) : (
        <Card>
          <CardContent className="space-y-0.5">
            {entries.map((entry, i) => (
              <div key={i} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
                <span className="w-12 shrink-0 text-xs tabular-nums text-muted-foreground">{entry.time ?? "—"}</span>
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  <DynamicIcon name={entry.icon} className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{entry.title}</p>
                </div>
                {entry.detail && <span className="shrink-0 text-xs text-muted-foreground">{entry.detail}</span>}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
