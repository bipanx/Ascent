/**
 * Provider-agnostic contract for the AI Coach. Nothing in the app talks to
 * an LLM SDK directly — everything goes through `AIService`
 * (src/lib/ai/service.ts), which picks an `AIProvider` implementation
 * based on `AI_PROVIDER`. See src/lib/ai/README.md.
 */

export interface UserAIContext {
  displayName: string;
  level: number;
  xp: number;
  coins: number;
  overallStreak: { current: number; best: number };
  weeklyCompletionRate: number; // 0-100
  monthlyCompletionRate: number; // 0-100
  goals: { title: string; category: string; status: string }[];
  habits: {
    name: string;
    category: string;
    frequencyType: string;
    currentStreak: number;
    bestStreak: number;
    completionRate30d: number; // 0-100
    status: string;
  }[];
  recentMisses: string[];
  activeChallenge: { title: string; progress: number } | null;
  activeCourse: { title: string; progressPercent: number } | null;
  recovery: { tier: "on-track" | "recovering" | "restart"; missedDays: number } | null;
}

export interface AIChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface WeeklyStatsInput {
  overallCompletion: number;
  bestHabit: { name: string; rate: number } | null;
  weakestHabit: { name: string; rate: number } | null;
  bestStreak: number;
  xpEarned: number;
}

export interface AIProvider {
  chat(context: UserAIContext, history: AIChatMessage[], message: string): Promise<string>;
  analyzeProgress(context: UserAIContext): Promise<string>;
  generateHabitPlan(context: UserAIContext, goalDescription: string): Promise<string>;
  generateMotivation(context: UserAIContext): Promise<string>;
  generateWeeklyReview(context: UserAIContext, stats: WeeklyStatsInput): Promise<string>;
}
