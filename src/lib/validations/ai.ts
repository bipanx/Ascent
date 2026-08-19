import { z } from "zod";

export const chatSchema = z.object({
  conversationId: z.string().optional().nullable(),
  message: z.string().trim().min(1).max(2000),
});

export const habitPlanSchema = z.object({
  goalDescription: z.string().trim().min(3).max(300),
});
