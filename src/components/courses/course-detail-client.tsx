"use client";

import Link from "next/link";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DynamicIcon } from "@/components/dynamic-icon";
import { LessonItem } from "./lesson-item";
import { useCourse, useEnrollCourse } from "@/hooks/use-courses";

export function CourseDetailClient({ id }: { id: string }) {
  const { data, isLoading } = useCourse(id);
  const enroll = useEnrollCourse();

  if (isLoading || !data) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 p-4 md:p-6">
        <Skeleton className="h-24" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  const { course, myProgress, completedLessonIds } = data;
  const completedSet = new Set(completedLessonIds);

  async function handleEnroll() {
    try {
      await enroll.mutateAsync(id);
      toast.success("Enrolled — first lesson is below.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4 md:p-6">
      <Link href="/courses" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <DynamicIcon name="ChevronLeft" className="h-4 w-4" /> All courses
      </Link>

      <PageHeader
        title={course.title}
        description={course.description}
        action={
          !myProgress && (
            <Button onClick={handleEnroll} disabled={enroll.isPending}>
              Enroll
            </Button>
          )
        }
      />

      {myProgress && (
        <Card>
          <CardContent>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Your progress</span>
              <span className="font-medium">{myProgress.progressPercent}%</span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-primary transition-all" style={{ width: `${myProgress.progressPercent}%` }} />
            </div>
          </CardContent>
        </Card>
      )}

      <div className="space-y-5">
        {course.modules.map((module, i) => (
          <div key={module.id}>
            <h2 className="mb-2 font-heading text-sm font-semibold text-muted-foreground">
              Module {i + 1} · {module.title}
            </h2>
            <div className="space-y-2">
              {module.lessons.map((lesson) => (
                <LessonItem key={lesson.id} courseId={id} lesson={lesson} completed={completedSet.has(lesson.id)} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
