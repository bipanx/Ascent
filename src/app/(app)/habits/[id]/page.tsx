import type { Metadata } from "next";
import { HabitDetailClient } from "@/components/habits/habit-detail-client";

export const metadata: Metadata = { title: "Habit" };

export default async function HabitDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <HabitDetailClient id={id} />;
}
