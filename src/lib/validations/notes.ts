import { z } from "zod";

export const NOTE_CATEGORIES = ["Journal", "Reflection", "Ideas", "Other"] as const;

export const noteInputSchema = z.object({
  title: z.string().trim().max(120).optional().nullable(),
  content: z.string().trim().min(1, "Write something first.").max(5000),
  category: z.enum(NOTE_CATEGORIES).default("Journal"),
});
export type NoteInput = z.infer<typeof noteInputSchema>;

// Not `noteInputSchema.partial()` — `category` has a `.default(...)`, and
// Zod still applies it to a key the request never sent (see the same note
// on manifestationUpdateSchema in ./manifestations.ts). Redefined here so
// omitting `category` on a PATCH doesn't silently reset it to "Journal".
export const noteUpdateSchema = z.object({
  title: z.string().trim().max(120).optional().nullable(),
  content: z.string().trim().min(1, "Write something first.").max(5000).optional(),
  category: z.enum(NOTE_CATEGORIES).optional(),
});
export type NoteUpdateInput = z.infer<typeof noteUpdateSchema>;
