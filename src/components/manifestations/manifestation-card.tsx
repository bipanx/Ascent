import { DynamicIcon } from "@/components/dynamic-icon";
import { paletteForId } from "@/lib/manifestations/palette";
import { cn } from "@/lib/utils";
import type { Manifestation } from "@/hooks/use-manifestations";

const dateFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

/** The visual focus of the whole feature (spec §6-8) — large statement, generous whitespace, one soft brand-consistent tint per card. */
export function ManifestationCard({ manifestation, className }: { manifestation: Manifestation; className?: string }) {
  const palette = paletteForId(manifestation.id);

  return (
    <div
      className={cn(
        "relative flex h-full w-full flex-col items-center justify-center gap-5 rounded-[28px] p-8 text-center ring-1",
        palette.card,
        palette.ring,
        className
      )}
    >
      {manifestation.isFavorite && (
        <DynamicIcon name="Heart" className={cn("absolute top-5 right-5 h-4 w-4 fill-current", palette.accent)} />
      )}

      <DynamicIcon name="Sparkles" className={cn("h-7 w-7", palette.accent)} />

      <p className={cn("text-xs font-semibold tracking-[0.2em]", palette.accent)}>MANIFESTATION</p>

      <p className="line-clamp-8 font-heading text-xl leading-snug font-semibold text-foreground sm:text-2xl">
        &ldquo;{manifestation.content}&rdquo;
      </p>

      <span className="rounded-full bg-background/70 px-3 py-1 text-xs font-medium text-foreground/80 ring-1 ring-border/60">
        {manifestation.category}
      </span>

      <p className="text-xs text-muted-foreground">Created {dateFormatter.format(new Date(manifestation.createdAt))}</p>
    </div>
  );
}
