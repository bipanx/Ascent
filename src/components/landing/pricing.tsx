import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DynamicIcon } from "@/components/dynamic-icon";

const FREE_FEATURES = [
  "Unlimited basic habits",
  "XP, coins, levels, and badges",
  "Community feed and challenges",
  "Basic progress analytics",
  "AI coach — limited conversations",
];

const PREMIUM_FEATURES = [
  "Unlimited AI coach conversations",
  "Advanced analytics and weekly reviews",
  "Personalized habit plans",
  "Premium courses and challenges",
  "Priority support",
];

export function Pricing() {
  return (
    <section id="pricing" className="mx-auto max-w-6xl px-4 py-16 md:py-24">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">Start free, upgrade later</h2>
        <p className="mt-3 text-muted-foreground">Every core feature works on the free plan — no artificial limits on habits.</p>
      </div>

      <div className="mx-auto mt-10 grid max-w-3xl gap-6 sm:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-6">
          <h3 className="font-heading text-lg font-semibold">Free</h3>
          <p className="mt-1 text-sm text-muted-foreground">Everything you need to build real habits.</p>
          <p className="mt-4 text-3xl font-semibold">$0</p>
          <ul className="mt-5 space-y-2.5 text-sm">
            {FREE_FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-2">
                <DynamicIcon name="Check" className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                {f}
              </li>
            ))}
          </ul>
          <Button variant="outline" className="mt-6 w-full" render={<Link href="/register">Start Your Journey</Link>} />
        </div>

        <div className="rounded-2xl border-2 border-primary bg-card p-6">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-lg font-semibold">Premium</h3>
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">Coming soon</span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">For deeper AI coaching and advanced insight.</p>
          <p className="mt-4 text-3xl font-semibold">
            $9<span className="text-base font-normal text-muted-foreground">/mo</span>
          </p>
          <ul className="mt-5 space-y-2.5 text-sm">
            {PREMIUM_FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-2">
                <DynamicIcon name="Check" className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                {f}
              </li>
            ))}
          </ul>
          <Button className="mt-6 w-full" disabled>
            Coming soon
          </Button>
        </div>
      </div>
    </section>
  );
}
