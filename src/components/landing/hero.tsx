import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DynamicIcon } from "@/components/dynamic-icon";

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -top-40 -z-10 h-[480px] bg-[radial-gradient(ellipse_at_top,var(--primary)_0%,transparent_60%)] opacity-[0.12]"
      />
      <div className="mx-auto max-w-4xl px-4 pt-20 pb-16 text-center md:pt-28 md:pb-24">
        <div className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
          <DynamicIcon name="Sparkles" className="h-3.5 w-3.5 text-primary" />
          Now with an AI growth coach
        </div>

        <h1 className="text-balance font-heading text-4xl font-semibold tracking-tight md:text-6xl">
          Become <span className="text-primary">1% Better</span> Every Day.
        </h1>

        <p className="mx-auto mt-5 max-w-xl text-pretty text-lg text-muted-foreground">
          Build better habits, learn together, and get personalized guidance from your AI growth coach.
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button size="lg" className="h-11 px-6 text-base" render={<Link href="/register">Start Your Journey</Link>} />
          <Button
            size="lg"
            variant="outline"
            className="h-11 px-6 text-base"
            render={<a href="#challenges">Explore Challenges</a>}
          />
        </div>

        <p className="mt-4 text-xs text-muted-foreground">Free to start. No credit card required.</p>
      </div>
    </section>
  );
}
