"use client";

import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { DynamicIcon } from "@/components/dynamic-icon";
import type { DashboardResponse } from "@/hooks/use-dashboard";

/** Compact "continue where you left off" row for the Today page (spec §27/§41/§40). */
export function ActiveProgressRow({
  challenge,
  course,
}: {
  challenge: DashboardResponse["activeChallenge"];
  course: DashboardResponse["activeCourse"];
}) {
  if (!challenge && !course) return null;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {challenge && (
        <Card>
          <CardContent className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <DynamicIcon name="Swords" className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <Link href={`/challenges/${challenge.id}`} className="truncate text-sm font-medium hover:underline">
                {challenge.title}
              </Link>
              <div className="mt-1 flex items-center gap-2">
                <Progress value={challenge.progress} className="h-1.5" />
                <span className="shrink-0 text-xs text-muted-foreground">
                  {challenge.daysCompleted}/{challenge.durationDays}d
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
      {course && (
        <Card>
          <CardContent className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <DynamicIcon name="GraduationCap" className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <Link href={`/courses/${course.id}`} className="truncate text-sm font-medium hover:underline">
                {course.title}
              </Link>
              <div className="mt-1 flex items-center gap-2">
                <Progress value={course.progressPercent} className="h-1.5" />
                <span className="shrink-0 text-xs text-muted-foreground">{course.progressPercent}%</span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
