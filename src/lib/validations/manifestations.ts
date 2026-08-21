import { z } from "zod";

export const MANIFESTATION_CATEGORIES = [
  "Personal",
  "Career",
  "Health",
  "Money",
  "Relationships",
  "Learning",
  "Other",
] as const;

// NEVER = "keep it in my collection but don't remind me on the dashboard" (spec §27).
export const MANIFESTATION_FREQUENCIES = ["DAILY", "WEEKLY", "OCCASIONAL", "NEVER"] as const;
export const MANIFESTATION_STATUSES = ["ACTIVE", "PAUSED", "ARCHIVED"] as const;

// The only truly required field is the statement itself (spec §15) —
// everything else defaults so creation stays a <15-second action.
export const manifestationInputSchema = z.object({
  content: z.string().trim().min(3, "Write at least a few words.").max(300),
  category: z.enum(MANIFESTATION_CATEGORIES).default("Personal"),
  frequency: z.enum(MANIFESTATION_FREQUENCIES).default("OCCASIONAL"),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional().nullable(),
});
export type ManifestationInput = z.infer<typeof manifestationInputSchema>;

// Deliberately NOT `manifestationInputSchema.partial()` — every field
// above has a `.default(...)`, and Zod still applies those defaults to
// keys the update request never sent (verified: `.partial()` does not
// leave a defaulted field truly absent). That would make e.g. PATCH
// { status: "ARCHIVED" } silently reset frequency/category back to their
// defaults. Each field is redefined here, `.optional()` with no default,
// so an omitted key is genuinely left out of the Prisma update payload.
export const manifestationUpdateSchema = z.object({
  content: z.string().trim().min(3, "Write at least a few words.").max(300).optional(),
  category: z.enum(MANIFESTATION_CATEGORIES).optional(),
  frequency: z.enum(MANIFESTATION_FREQUENCIES).optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional().nullable(),
  status: z.enum(MANIFESTATION_STATUSES).optional(),
});
export type ManifestationUpdateInput = z.infer<typeof manifestationUpdateSchema>;
