import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DynamicIcon } from "@/components/dynamic-icon";

/**
 * "A little reminder" (spec P4 §20-21) — the dashboard already decided
 * whether/which manifestation to show server-side (src/lib/manifestations/
 * eligibility.ts, respecting status/dates/frequency), so this component is
 * purely presentational. A gentle fade/slide-in on mount, never a blocking
 * popup.
 */
export function ManifestationReminderCard({ manifestation }: { manifestation: { id: string; content: string; category: string } }) {
  return (
    <Card className="animate-in fade-in slide-in-from-bottom-2 border-ai/20 bg-ai/5 duration-500">
      <CardContent className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ai/15 text-ai">
          <DynamicIcon name="Sparkles" className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-muted-foreground">✨ A little reminder</p>
          <p className="mt-1 font-heading text-sm leading-snug font-medium">&ldquo;{manifestation.content}&rdquo;</p>
          <Button variant="link" size="sm" className="mt-1 h-auto px-0" render={<Link href="/manifestations">View manifestation</Link>} />
        </div>
      </CardContent>
    </Card>
  );
}
