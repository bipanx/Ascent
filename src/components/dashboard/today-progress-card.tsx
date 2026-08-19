import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

export function TodayProgressCard({
  completed,
  total,
  percent,
  xpEarnedToday,
  coinsEarnedToday,
}: {
  completed: number;
  total: number;
  percent: number;
  xpEarnedToday: number;
  coinsEarnedToday: number;
}) {
  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex items-baseline justify-between">
          <p className="text-sm font-medium text-muted-foreground">Today&apos;s Progress</p>
          <p className="font-heading text-lg font-semibold">
            {completed} / {total}
          </p>
        </div>
        <Progress
          value={percent}
          className="[&_[data-slot=progress-track]]:h-2.5 [&_[data-slot=progress-indicator]]:bg-success"
        />
        <div className="flex items-center gap-4 pt-1 text-sm">
          <span className="font-medium text-xp">+{xpEarnedToday} XP</span>
          <span className="font-medium text-coin-foreground">+{coinsEarnedToday} coins</span>
          <span className="ml-auto text-xs text-muted-foreground">{percent}% complete</span>
        </div>
      </CardContent>
    </Card>
  );
}
