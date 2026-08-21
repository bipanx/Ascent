import { DynamicIcon } from "@/components/dynamic-icon";

const FEATURES = [
  {
    icon: "ListChecks",
    title: "Habit tracking that fits your life",
    description:
      "Daily, weekday, or custom frequencies, difficulty-aware rewards, and a Recovery Mode that helps you restart instead of punishing a missed day.",
  },
  {
    icon: "Trophy",
    title: "Gamification that stays classy",
    description:
      "XP, levels, coins, and badges reward real consistency — no gimmicks, no pay-to-win, no pressure to be perfect.",
  },
  {
    icon: "Users",
    title: "A community built for accountability",
    description:
      "Share achievements, progress, and struggles. People support you — measured in encouragement, not vanity likes.",
  },
  {
    icon: "Sparkles",
    title: "An AI coach that knows your data",
    description:
      "Ask it to analyze your progress, build a 30-day plan, or help you restart after a hard week — it reasons over your real habits and streaks.",
  },
  {
    icon: "GraduationCap",
    title: "Courses that turn into habits",
    description:
      "Structured lessons on discipline, fitness, and focus — each one can spin up a real habit in your tracker, not just a video you forget.",
  },
  {
    icon: "ChartLine",
    title: "Progress you can actually read",
    description:
      "Clear trends on your best and weakest habits, your most consistent day, and an automated weekly review with one concrete recommendation.",
  },
];

export function Features() {
  return (
    <section id="features" className="mx-auto max-w-6xl px-4 py-16 md:py-24">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">
          Everything you need to actually change
        </h2>
        <p className="mt-3 text-muted-foreground">
          Not another checklist app — a system that helps you improve, together, and recover when you fail.
        </p>
      </div>

      <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f) => (
          <div key={f.title} className="rounded-2xl border border-border bg-card p-6 transition-shadow hover:shadow-sm">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <DynamicIcon name={f.icon} className="h-5 w-5" />
            </div>
            <h3 className="font-heading font-semibold">{f.title}</h3>
            <p className="mt-1.5 text-sm text-muted-foreground">{f.description}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
