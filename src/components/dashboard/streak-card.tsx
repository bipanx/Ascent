import { Card, CardContent } from "@/components/ui/card";
import { DynamicIcon } from "@/components/dynamic-icon";

export function StreakCard({ current, best }: { current: number; best: number }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-streak/15">
          <DynamicIcon name="Flame" className="h-6 w-6 text-streak" />
        </div>
        <div>
          <p className="font-heading text-2xl font-semibold">
            {current} day{current === 1 ? "" : "s"}
          </p>
          <p className="text-xs text-muted-foreground">Current streak · Best streak: {best} days</p>
        </div>
      </CardContent>
    </Card>
  );
}
