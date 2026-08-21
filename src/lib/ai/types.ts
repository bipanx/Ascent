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
  /**
   * Set only when the user arrived via a check-in's REPLY button (spec
   * §11) — lets the coach open already knowing what's being discussed
   * instead of the user having to repeat the question.
   */
  activeCheckIn: { question: string } | null;
  /**
   * Set only when the current message matches a financial-question pattern
   * (money spec §23/§33) — populated per-turn by AIService.chat() via
   * src/lib/ai/finance-intent.ts, never unconditionally. Keeps the AI from
   * ever seeing the full transaction table, while still letting it answer
   * with real, backend-calculated numbers instead of inventing them
   * (money spec §41).
   */
  financialSnapshot: FinancialSnapshot | null;
}

export interface FinancialSnapshot {
  incomeThisMonth: number; // minor units
  spentThisMonth: number;
  savedThisMonth: number;
  investmentValue: number;
  investmentReturnPercent: number;
  budget: { spent: number; total: number; percentUsed: number };
  topSpending: { category: string; amount: number; percentOfTotal: number }[];
  savingsGoals: { name: string; currentAmount: number; targetAmount: number; percentComplete: number }[];
  netWorth: number;
  currency: string;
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

export interface DailyPlanInput {
  priorityTasks: { title: string; priority: string }[];
  habitsDueToday: number;
}

export interface MonthlyFinancialStatsInput {
  income: number; // minor units
  expenses: number;
  saved: number;
  invested: number;
  topCategory: string | null;
  topCategoryAmount: number | null;
  savingsGoalProgress: number | null; // 0-100
  investmentReturnPercent: number;
}

export interface AIProvider {
  chat(context: UserAIContext, history: AIChatMessage[], message: string): Promise<string>;
  analyzeProgress(context: UserAIContext): Promise<string>;
  generateHabitPlan(context: UserAIContext, goalDescription: string): Promise<string>;
  generateMotivation(context: UserAIContext): Promise<string>;
  generateWeeklyReview(context: UserAIContext, stats: WeeklyStatsInput): Promise<string>;
  /** The Today page's "Good morning" summary (spec §15). */
  generateDailyPlan(context: UserAIContext, input: DailyPlanInput): Promise<string>;
  /** The AI-generated monthly financial summary (money spec §27) — descriptive only, never advice/predictions. */
  generateMonthlyFinancialReview(context: UserAIContext, stats: MonthlyFinancialStatsInput): Promise<string>;
  /**
   * Classifies a free-form message (spec §6) and, for TASK/HABIT/GOAL,
   * proposes a structured action. Returns `unknown` on purpose — a
   * provider's output (especially a real model's) is untrusted until
   * AIService validates it against `classificationResultSchema`
   * (src/lib/validations/ai-actions.ts). Never parse/trust this directly.
   */
  classify(context: UserAIContext, history: AIChatMessage[], message: string): Promise<unknown>;
  /**
   * AI Daily Capture (P6) — decomposes one free-form paragraph about the
   * user's day into several structured items (one per clause), never
   * merging multiple activities into one item. Returns `unknown[]` on
   * purpose, same reasoning as classify(): every element is untrusted until
   * AIService.captureDay() validates it against `captureItemSchema`
   * (src/lib/validations/life-events.ts).
   */
  extractLifeEvents(context: UserAIContext, text: string): Promise<unknown[]>;
}
