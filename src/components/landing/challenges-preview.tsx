import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DynamicIcon } from "@/components/dynamic-icon";

const CHALLENGES = [
  { title: "30-Day Morning Routine", category: "Productivity", days: 30 },
  { title: "21-Day Reading Challenge", category: "Learning", days: 21 },
  { title: "30-Day Fitness Challenge", category: "Fitness", days: 30 },
  { title: "7-Day Digital Detox", category: "Mindfulness", days: 7 },
];

export function ChallengesPreview() {
  return (
    <section id="challenges" className="mx-auto max-w-6xl px-4 py-16 md:py-24">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">
          Healthy competition, real accountability
        </h2>
        <p className="mt-3 text-muted-foreground">
          Join community challenges, track progress on a friendly leaderboard, and earn XP, coins, and badges together.
        </p>
      </div>

      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {CHALLENGES.map((c) => (
          <div key={c.title} className="rounded-2xl border border-border bg-card p-5">
            <DynamicIcon name="Swords" className="h-5 w-5 text-primary" />
            <h3 className="mt-3 font-heading text-sm font-semibold">{c.title}</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {c.category} · {c.days} days
            </p>
          </div>
        ))}
      </div>

      <div className="mt-8 flex justify-center">
        <Button render={<Link href="/register">Join a challenge</Link>} />
      </div>
    </section>
  );
}
