"use client";

import { Card, CardContent } from "@/components/ui/card";
import { DynamicIcon } from "@/components/dynamic-icon";
import { Skeleton } from "@/components/ui/skeleton";
import { useDailyMotivation } from "@/hooks/use-ai";

export function DailyMotivationCard() {
  const { data, isLoading } = useDailyMotivation();

  return (
    <Card className="border-primary/20 bg-primary/5">
      <CardContent className="flex gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
          <DynamicIcon name="Sparkles" className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">Today&apos;s motivation</p>
          {isLoading ? (
            <Skeleton className="mt-2 h-4 w-4/5" />
          ) : (
            <p className="mt-1 text-sm">{data?.motivation}</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
