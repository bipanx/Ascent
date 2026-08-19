const TESTIMONIALS = [
  {
    quote:
      "The Recovery Mode thing genuinely changed how I relate to missing a day. I used to give up entirely after breaking a streak.",
    name: "Maya",
    role: "Student, illustrative example",
  },
  {
    quote:
      "Asking the AI coach 'why am I losing consistency' and getting an answer based on my actual habits instead of generic advice was the first time this kind of tool felt useful.",
    name: "Daniel",
    role: "Freelancer, illustrative example",
  },
  {
    quote:
      "The community feed doesn't feel like social media. People post struggles, not just wins, and it's actually encouraging.",
    name: "Priya",
    role: "Exam prep, illustrative example",
  },
];

/** Illustrative placeholders (spec §27) — clearly labeled as examples, not real user reviews. */
export function Testimonials() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 md:py-24">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">What people are saying</h2>
        <p className="mt-3 text-sm text-muted-foreground">Illustrative examples of the experience we&apos;re building toward.</p>
      </div>

      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {TESTIMONIALS.map((t) => (
          <figure key={t.name} className="rounded-2xl border border-border bg-card p-6">
            <blockquote className="text-sm text-foreground">&ldquo;{t.quote}&rdquo;</blockquote>
            <figcaption className="mt-4 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{t.name}</span> · {t.role}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
