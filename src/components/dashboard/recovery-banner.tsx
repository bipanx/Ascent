import { Card, CardContent } from "@/components/ui/card";
import { DynamicIcon } from "@/components/dynamic-icon";
import type { DashboardResponse } from "@/hooks/use-dashboard";

export function RecoveryBanner({ recovery }: { recovery: NonNullable<DashboardResponse["recovery"]> }) {
  return (
    <Card className="border-streak/30 bg-streak/5">
      <CardContent className="flex gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-streak/15 text-streak">
          <DynamicIcon name="HeartHandshake" className="h-4 w-4" />
        </div>
        <div>
          <p className="text-sm font-semibold">{recovery.headline}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{recovery.message}</p>
          {recovery.suggestion && <p className="mt-1 text-sm font-medium text-streak-foreground">{recovery.suggestion}</p>}
        </div>
      </CardContent>
    </Card>
  );
}
