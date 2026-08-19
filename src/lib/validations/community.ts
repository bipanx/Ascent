import { z } from "zod";

export const POST_TYPES = ["ACHIEVEMENT", "PROGRESS", "STRUGGLE", "QUESTION"] as const;
export const POST_VISIBILITY = ["PUBLIC", "FOLLOWERS", "PRIVATE"] as const;

export const createPostSchema = z.object({
  type: z.enum(POST_TYPES),
  content: z.string().trim().min(1, "Say something first").max(2000),
  visibility: z.enum(POST_VISIBILITY).default("PUBLIC"),
  metadata: z.record(z.string(), z.unknown()).optional().nullable(),
});
export type CreatePostInput = z.infer<typeof createPostSchema>;

export const createCommentSchema = z.object({
  content: z.string().trim().min(1).max(1000),
  parentId: z.string().optional().nullable(),
});

export const reportSchema = z.object({
  targetType: z.enum(["POST", "COMMENT", "USER"]),
  postId: z.string().optional(),
  commentId: z.string().optional(),
  targetUserId: z.string().optional(),
  reason: z.string().trim().min(3).max(200),
  details: z.string().max(1000).optional(),
});
