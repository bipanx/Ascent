import type { Metadata } from "next";
import { CourseDetailClient } from "@/components/courses/course-detail-client";

export const metadata: Metadata = { title: "Course" };

export default async function CourseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CourseDetailClient id={id} />;
}
