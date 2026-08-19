import { prisma } from "@/lib/prisma";
import { buildUserContext } from "./context";
import { MockAIProvider } from "./providers/mock";
import type { AIChatMessage, AIProvider, WeeklyStatsInput } from "./types";

let cachedProvider: AIProvider | null = null;

/**
 * Selects the active provider from AI_PROVIDER ("mock" | "anthropic").
 * The Anthropic SDK is only imported when actually selected, so the
 * mock-only path (the default) never needs @anthropic-ai/sdk or a key.
 */
async function getProvider(): Promise<AIProvider> {
  if (cachedProvider) return cachedProvider;
  const kind = (process.env.AI_PROVIDER || "mock").toLowerCase();
  if (kind === "anthropic") {
    const { AnthropicProvider } = await import("./providers/anthropic");
    cachedProvider = new AnthropicProvider();
  } else {
    cachedProvider = new MockAIProvider();
  }
  return cachedProvider;
}

export interface ChatResult {
  conversationId: string;
  reply: string;
}

/**
 * The only surface the rest of the app talks to for AI features (spec
 * §17). Route handlers under /api/ai/* call these — never a provider or
 * an AI SDK directly.
 */
export const AIService = {
  async chat(userId: string, conversationId: string | null, message: string): Promise<ChatResult> {
    const context = await buildUserContext(userId);

    let conversation = conversationId
      ? await prisma.aIConversation.findFirst({
          where: { id: conversationId, userId },
          include: { messages: { orderBy: { createdAt: "asc" } } },
        })
      : null;

    if (!conversation) {
      conversation = await prisma.aIConversation.create({
        data: { userId, title: message.slice(0, 60) || "New conversation" },
        include: { messages: true },
      });
    }

    const history: AIChatMessage[] = conversation.messages.map((m) => ({
      role: m.role === "ASSISTANT" ? "assistant" : "user",
      content: m.content,
    }));

    const provider = await getProvider();
    const reply = await provider.chat(context, history, message);

    await prisma.$transaction([
      prisma.aIMessage.create({
        data: { conversationId: conversation.id, role: "USER", content: message },
      }),
      prisma.aIMessage.create({
        data: { conversationId: conversation.id, role: "ASSISTANT", content: reply },
      }),
      prisma.aIConversation.update({ where: { id: conversation.id }, data: {} }), // bumps updatedAt
    ]);

    return { conversationId: conversation.id, reply };
  },

  async analyzeProgress(userId: string): Promise<string> {
    const context = await buildUserContext(userId);
    return (await getProvider()).analyzeProgress(context);
  },

  async generateHabitPlan(userId: string, goalDescription: string): Promise<string> {
    const context = await buildUserContext(userId);
    return (await getProvider()).generateHabitPlan(context, goalDescription);
  },

  async generateMotivation(userId: string): Promise<string> {
    const context = await buildUserContext(userId);
    return (await getProvider()).generateMotivation(context);
  },

  async generateWeeklyReview(userId: string, stats: WeeklyStatsInput): Promise<string> {
    const context = await buildUserContext(userId);
    return (await getProvider()).generateWeeklyReview(context, stats);
  },
};
