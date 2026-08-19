import { DynamicIcon } from "@/components/dynamic-icon";

const STEPS = [
  {
    icon: "Target",
    title: "Set a goal, build habits",
    description: "Tell us what you're working toward. We help you turn it into small, trackable daily habits.",
  },
  {
    icon: "Flame",
    title: "Show up, earn XP",
    description: "Complete habits, keep your streak alive, and level up — coins and badges follow real consistency.",
  },
  {
    icon: "Sparkles",
    title: "Get coached, not judged",
    description: "Your AI coach reads your actual progress and helps you adjust — especially after a rough week.",
  },
  {
    icon: "Users",
    title: "Grow with others",
    description: "Share wins and struggles, join challenges, and get support from people building the same discipline.",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-16 md:py-24">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">How it works</h2>
        <p className="mt-3 text-muted-foreground">
          One loop, repeated daily: goal → habit → action → progress → support → better habits.
        </p>
      </div>

      <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((step, i) => (
          <div key={step.title} className="relative rounded-2xl border border-border bg-card p-6">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <DynamicIcon name={step.icon} className="h-5 w-5" />
            </div>
            <div className="mb-1 text-xs font-medium text-muted-foreground">Step {i + 1}</div>
            <h3 className="font-heading font-semibold">{step.title}</h3>
            <p className="mt-1.5 text-sm text-muted-foreground">{step.description}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
