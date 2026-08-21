import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";

export const metadata: Metadata = { title: "Fitness" };

// Placeholder shell — sidebar entry only for now (see src/lib/constants.ts's
// NAV_ITEMS, hideOnMobile: true). Fitness tracking itself isn't built yet;
// this page exists so the nav link has somewhere real to go.
export default function FitnessPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 md:p-6">
      <PageHeader title="Fitness" description="Your workouts and activity, in one place." />
      <EmptyState
        icon="Dumbbell"
        title="Fitness is coming soon."
        description="This space will bring together your workouts and activity logs."
      />
    </div>
  );
}
