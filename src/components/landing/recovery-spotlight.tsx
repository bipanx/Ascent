import { DynamicIcon } from "@/components/dynamic-icon";

export function RecoverySpotlight() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 md:py-24">
      <div className="grid items-center gap-10 rounded-3xl border border-border bg-card p-8 md:grid-cols-2 md:p-12">
        <div>
          <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-streak/15 px-3 py-1 text-xs font-medium text-streak-foreground">
            <DynamicIcon name="HeartHandshake" className="h-3.5 w-3.5" />
            Recovery Mode
          </div>
          <h2 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">
            You don&apos;t need to be perfect. You need to keep progressing.
          </h2>
          <p className="mt-4 text-muted-foreground">
            Miss a few days and most apps just tell you your streak is broken. Ascent doesn&apos;t. It recognizes the
            rough patch and helps you restart with something smaller — because a permanent record of every slip isn&apos;t
            what actually builds consistency.
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-background p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <DynamicIcon name="Footprints" className="h-4 w-4" />
            Morning Run
          </div>
          <div className="rounded-xl bg-muted/60 p-4">
            <p className="text-sm font-medium">You&apos;ve had a difficult few days.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Let&apos;s restart with a smaller goal today — even a 5-minute walk counts.
            </p>
          </div>
          <div className="mt-4 flex items-center justify-between rounded-xl border border-border p-3 text-sm">
            <span className="text-muted-foreground">Best streak preserved</span>
            <span className="font-semibold text-streak">24 days</span>
          </div>
        </div>
      </div>
    </section>
  );
}
