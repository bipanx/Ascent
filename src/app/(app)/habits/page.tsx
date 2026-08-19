import type { Metadata } from "next";
import { HabitsClient } from "@/components/habits/habits-client";

export const metadata: Metadata = { title: "Habits" };

export default function HabitsPage() {
  return <HabitsClient />;
}
