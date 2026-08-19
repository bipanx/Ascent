import Anthropic from "@anthropic-ai/sdk";
import type { AIChatMessage, AIProvider, UserAIContext, WeeklyStatsInput } from "../types";

/**
 * Real provider, wired but inactive until ANTHROPIC_API_KEY is set and
 * AI_PROVIDER=anthropic (see src/lib/ai/service.ts + .env.example).
 * Uses the official @anthropic-ai/sdk — never called from the frontend,
 * only from AIService on the server.
 */
export class AnthropicProvider implements AIProvider {
  private client: Anthropic;
  private model: string;

  constructor() {
    this.client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    this.model = process.env.ANTHROPIC_MODEL || "claude-opus-5";
  }

  private systemPrompt(context: UserAIContext): string {
    return [
      "You are the Growth Coach inside a personal habit-and-growth app.",
      "Your voice: direct, warm, never preachy, never guilt-inducing.",
      "Core product principle: users don't need to be perfect, they need to keep progressing.",
      "When someone has missed habits, never say a streak is 'broken' — help them restart with a smaller, concrete action (Recovery Mode).",
      "Keep replies concise (usually under 150 words) and reference the user's actual data below when relevant.",
      "",
      "User context:",
      JSON.stringify(context, null, 2),
    ].join("\n");
  }

  private async complete(system: string, messages: Anthropic.MessageParam[]): Promise<string> {
    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: 1024,
      system,
      messages,
    });
    const textBlock = response.content.find((b): b is Anthropic.TextBlock => b.type === "text");
    return textBlock?.text ?? "";
  }

  async chat(context: UserAIContext, history: AIChatMessage[], message: string): Promise<string> {
    const messages: Anthropic.MessageParam[] = [
      ...history.map((m) => ({ role: m.role, content: m.content }) as Anthropic.MessageParam),
      { role: "user", content: message },
    ];
    return this.complete(this.systemPrompt(context), messages);
  }

  async analyzeProgress(context: UserAIContext): Promise<string> {
    return this.complete(this.systemPrompt(context), [
      { role: "user", content: "Analyze my progress based on the context above." },
    ]);
  }

  async generateHabitPlan(context: UserAIContext, goalDescription: string): Promise<string> {
    return this.complete(this.systemPrompt(context), [
      { role: "user", content: `Create a realistic 30-day plan for: ${goalDescription}` },
    ]);
  }

  async generateMotivation(context: UserAIContext): Promise<string> {
    return this.complete(this.systemPrompt(context), [
      { role: "user", content: "Give me a short, specific motivational message for right now." },
    ]);
  }

  async generateWeeklyReview(context: UserAIContext, stats: WeeklyStatsInput): Promise<string> {
    return this.complete(this.systemPrompt(context), [
      {
        role: "user",
        content: `Write a short weekly review and one concrete recommendation for next week, based on this week's stats: ${JSON.stringify(
          stats
        )}`,
      },
    ]);
  }
}
