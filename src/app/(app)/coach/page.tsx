import type { Metadata } from "next";
import { CoachClient } from "@/components/coach/coach-client";

export const metadata: Metadata = { title: "AI Coach" };

export default function CoachPage() {
  return <CoachClient />;
}
