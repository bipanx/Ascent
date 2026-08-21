import { z } from "zod";

// No object storage configured for this app — an attachment is stored as
// a small inline data: URL (AIMessage.attachmentUrl), so it's capped well
// below what would bloat the database. 4MB original file (~5.4MB once
// base64-encoded) is generous for a chat attachment, not a document store.
const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024;

export const chatAttachmentSchema = z.object({
  name: z.string().trim().min(1).max(200),
  type: z.string().trim().min(1).max(100),
  size: z.number().int().min(0).max(MAX_ATTACHMENT_BYTES),
  dataUrl: z.string().trim().min(1).max(Math.ceil((MAX_ATTACHMENT_BYTES * 4) / 3) + 100),
});
export type ChatAttachment = z.infer<typeof chatAttachmentSchema>;

export const chatSchema = z
  .object({
    conversationId: z.string().optional().nullable(),
    message: z.string().trim().max(2000),
    // Set when arriving via a check-in's REPLY button (spec §11).
    checkInId: z.string().optional().nullable(),
    attachment: chatAttachmentSchema.optional().nullable(),
  })
  // A message can be attachment-only (no caption) but never fully empty.
  .refine((data) => data.message.length > 0 || !!data.attachment, {
    message: "Write a message or attach a file.",
    path: ["message"],
  });

export const habitPlanSchema = z.object({
  goalDescription: z.string().trim().min(3).max(300),
});
