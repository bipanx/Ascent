import type { Metadata } from "next";
import { Suspense } from "react";
import { CoachClient } from "@/components/coach/coach-client";

export const metadata: Metadata = { title: "AI Coach" };

export default function CoachPage() {
  return (
    // CoachClient reads ?checkin= via useSearchParams (spec §11) — needs a
    // Suspense boundary so the rest of the page can still prerender.
    <Suspense>
      <CoachClient />
    </Suspense>
  );
}
