/**
 * Soft card backgrounds for the manifestation carousel (spec §6) — a small
 * rotation of pastel tints that stay inside the brand rather than one loud
 * color per card. Deterministic per manifestation (hashed from its id) so
 * the same card always looks the same across renders/reloads.
 */
export interface ManifestationPalette {
  name: string;
  card: string;
  ring: string;
  accent: string;
}

export const MANIFESTATION_PALETTES: ManifestationPalette[] = [
  {
    name: "Indigo",
    card: "bg-gradient-to-br from-indigo-50 to-white dark:from-indigo-950/50 dark:to-card",
    ring: "ring-indigo-200/70 dark:ring-indigo-800/40",
    accent: "text-indigo-600 dark:text-indigo-400",
  },
  {
    name: "Emerald",
    card: "bg-gradient-to-br from-emerald-50 to-white dark:from-emerald-950/50 dark:to-card",
    ring: "ring-emerald-200/70 dark:ring-emerald-800/40",
    accent: "text-emerald-600 dark:text-emerald-400",
  },
  {
    name: "Lavender",
    card: "bg-gradient-to-br from-violet-50 to-white dark:from-violet-950/50 dark:to-card",
    ring: "ring-violet-200/70 dark:ring-violet-800/40",
    accent: "text-violet-600 dark:text-violet-400",
  },
  {
    name: "Mint",
    card: "bg-gradient-to-br from-teal-50 to-white dark:from-teal-950/50 dark:to-card",
    ring: "ring-teal-200/70 dark:ring-teal-800/40",
    accent: "text-teal-600 dark:text-teal-400",
  },
  {
    name: "Peach",
    card: "bg-gradient-to-br from-amber-50 to-white dark:from-amber-950/50 dark:to-card",
    ring: "ring-amber-200/70 dark:ring-amber-800/40",
    accent: "text-amber-600 dark:text-amber-400",
  },
];

export function paletteForId(id: string): ManifestationPalette {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return MANIFESTATION_PALETTES[hash % MANIFESTATION_PALETTES.length];
}
