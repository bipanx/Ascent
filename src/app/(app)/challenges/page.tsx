import type { Metadata } from "next";
import { ChallengesClient } from "@/components/challenges/challenges-client";

export const metadata: Metadata = { title: "Challenges" };

export default function ChallengesPage() {
  return <ChallengesClient />;
}
