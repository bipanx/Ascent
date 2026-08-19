"use client";

import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { DynamicIcon } from "@/components/dynamic-icon";
import { useCourses } from "@/hooks/use-courses";

export function CoursesClient() {
  const { data, isLoading } = useCourses();

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 md:p-6">
      <PageHeader title="Courses" description="Structured lessons that turn into real habits." />

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      ) : !data?.courses.length ? (
        <EmptyState icon="GraduationCap" title="Your learning journey starts here." description="New courses are on the way." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {data.courses.map((course) => (
            <Link key={course.id} href={`/courses/${course.id}`}>
              <Card className="h-full transition-shadow hover:shadow-sm">
                <CardContent className="flex h-full flex-col gap-3">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-xl"
                    style={{ backgroundColor: `${course.coverColor}1F`, color: course.coverColor }}
                  >
                    <DynamicIcon name="GraduationCap" className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-heading font-semibold">{course.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{course.description}</p>
                  </div>
                  <div className="mt-auto flex items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant="secondary" className="text-[10px]">{course.category}</Badge>
                    <span>{course.moduleCount} modules</span>
                    {course.myProgress && <span className="ml-auto font-medium text-primary">{course.myProgress.progressPercent}%</span>}
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
