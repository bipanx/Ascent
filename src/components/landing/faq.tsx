import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

const FAQS = [
  {
    q: "What happens if I miss a day?",
    a: "Nothing punitive. Ascent's Recovery Mode recognizes a missed day or a rough week and helps you restart with a smaller, realistic version of the habit instead of resetting everything or shaming you for it.",
  },
  {
    q: "Is the AI coach a generic chatbot?",
    a: "No — it reads your real habits, streaks, completion rates, and active challenges/courses before responding, so answers like \"why am I losing consistency\" are based on your actual data.",
  },
  {
    q: "Do I need a credit card to start?",
    a: "No. The free plan covers unlimited basic habits, gamification, community, and challenges. Premium (coming soon) adds deeper AI coaching and advanced analytics.",
  },
  {
    q: "Is my data private?",
    a: "Yes. Your habits and community visibility are controlled by privacy settings you choose — public profile, public habits, and public achievements can each be toggled independently.",
  },
  {
    q: "Can I use this for things other than fitness?",
    a: "Yes — habit categories cover health, fitness, learning, productivity, finance, relationships, mindfulness, and personal growth, or you can create your own.",
  },
];

export function FAQ() {
  return (
    <section id="faq" className="mx-auto max-w-3xl px-4 py-16 md:py-24">
      <div className="text-center">
        <h2 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">Frequently asked questions</h2>
      </div>

      <Accordion className="mt-10">
        {FAQS.map((item, i) => (
          <AccordionItem key={item.q} value={`item-${i}`}>
            <AccordionTrigger className="text-left font-heading">{item.q}</AccordionTrigger>
            <AccordionContent className="text-muted-foreground">{item.a}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}
