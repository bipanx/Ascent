import { Progress } from "@/components/ui/progress";
import type { XPProgress } from "@/lib/gamification";

export function XPBar({ level, xpProgress }: { level: number; xpProgress: XPProgress }) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="font-heading text-lg font-semibold">Level {level}</span>
        <span className="text-xs text-muted-foreground">
          {xpProgress.next ? `${xpProgress.xpToNextLevel} XP until Level ${xpProgress.next.level}` : "Max level"}
        </span>
      </div>
      <Progress
        value={xpProgress.percent}
        className="mt-2 [&_[data-slot=progress-track]]:h-2.5 [&_[data-slot=progress-indicator]]:bg-xp"
      />
    </div>
  );
}
