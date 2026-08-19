import type { Metadata } from "next";
import { ChallengeDetailClient } from "@/components/challenges/challenge-detail-client";

export const metadata: Metadata = { title: "Challenge" };

export default async function ChallengeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ChallengeDetailClient id={id} />;
}
