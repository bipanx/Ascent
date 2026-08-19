import type { AIChatMessage, AIProvider, UserAIContext, WeeklyStatsInput } from "../types";

/**
 * Fully-functional development provider — no external API calls, no key
 * required. Every response is built from the caller's *real* context
 * (habits, streaks, completion rates) rather than being a static canned
 * string, so the interface, the context pipeline, and the product feel
 * are all real; only the "intelligence" is templated. Swapping to a real
 * LLM later is a one-line env var change (AI_PROVIDER=anthropic) — see
 * src/lib/ai/README.md.
 */
export class MockAIProvider implements AIProvider {
  async chat(context: UserAIContext, history: AIChatMessage[], message: string): Promise<string> {
    const q = message.toLowerCase();

    if (q.includes("analyze") || q.includes("progress")) return this.analyzeProgress(context);
    if (q.includes("30-day") || q.includes("30 day") || q.includes("plan")) {
      return this.generateHabitPlan(context, message);
    }
    if (q.includes("restart") || q.includes("missing") || q.includes("missed") || q.includes("fail")) {
      return this.recoveryReply(context);
    }
    if (q.includes("focus") || q.includes("this week")) return this.focusThisWeekReply(context);
    if (q.includes("losing consistency") || q.includes("consistency")) return this.consistencyReply(context);
    if (q.includes("morning")) return this.morningRoutineReply(context);
    if (history.length === 0) return this.greeting(context);

    return this.generalReply(context, message);
  }

  async analyzeProgress(context: UserAIContext): Promise<string> {
    const lines: string[] = [];
    lines.push(
      `Here's where things stand, ${context.displayName}: your weekly completion rate is ${context.weeklyCompletionRate}%, ` +
        `and your overall streak is ${context.overallStreak.current} day${context.overallStreak.current === 1 ? "" : "s"} ` +
        `(best ever: ${context.overallStreak.best}).`
    );

    const sorted = [...context.habits].sort((a, b) => b.completionRate30d - a.completionRate30d);
    const best = sorted[0];
    const weakest = sorted[sorted.length - 1];

    if (best) lines.push(`Your strongest habit is "${best.name}" at ${best.completionRate30d}% over the last month.`);
    if (weakest && weakest.name !== best?.name) {
      lines.push(`"${weakest.name}" is the one slipping — ${weakest.completionRate30d}% completion. That's worth attention, not guilt.`);
    }

    if (context.recentMisses.length > 0) {
      lines.push(`You've missed ${context.recentMisses.join(", ")} for a couple of days in a row — a small restart there today would help more than trying to catch up all at once.`);
    }

    if (context.activeChallenge) {
      lines.push(`You're ${context.activeChallenge.progress}% through "${context.activeChallenge.title}" — keep going.`);
    }

    return lines.join("\n\n");
  }

  async generateHabitPlan(context: UserAIContext, goalDescription: string): Promise<string> {
    const topic = goalDescription.replace(/create a|30-day|plan/gi, "").trim() || "your goal";
    return [
      `Here's a realistic 30-day plan built around ${topic || "what you've told me"}:`,
      `**Days 1-7 — Foundation**: Pick one small, specific habit and complete it daily, even in a minimal version. Consistency beats intensity here.`,
      `**Days 8-14 — Reinforce**: Keep the habit, and add a simple reminder at the time you're most likely to follow through (you tend to complete habits most reliably on weekdays).`,
      `**Days 15-21 — Expand**: Once the first habit feels automatic, add a second small habit rather than making the first one harder.`,
      `**Days 22-30 — Stabilize**: Expect a rough day or two — that's normal. Use Recovery Mode instead of restarting the whole plan: just get back to the smallest version of the habit the next day.`,
      `You're currently Level ${context.level} with a ${context.overallStreak.current}-day streak, so you already have real momentum to build this on.`,
    ].join("\n\n");
  }

  async generateMotivation(context: UserAIContext): Promise<string> {
    if (context.recovery && context.recovery.tier !== "on-track") {
      return `You've had a difficult stretch — ${context.recovery.missedDays} day${context.recovery.missedDays === 1 ? "" : "s"} off track. That doesn't erase your progress. Pick the smallest version of one habit and do it today. That's the whole system working as intended.`;
    }
    if (context.overallStreak.current >= 7) {
      return `${context.overallStreak.current} days in a row, ${context.displayName} — that's real consistency. Keep today simple and protect the streak.`;
    }
    return `Small, repeated actions compound. One habit, done today, is worth more than a perfect plan you haven't started. You've got this, ${context.displayName}.`;
  }

  async generateWeeklyReview(context: UserAIContext, stats: WeeklyStatsInput): Promise<string> {
    const parts: string[] = [];
    parts.push(`Overall consistency this week: ${stats.overallCompletion}%.`);
    if (stats.bestHabit) parts.push(`Best habit: "${stats.bestHabit.name}" at ${stats.bestHabit.rate}%.`);
    if (stats.weakestHabit) {
      parts.push(
        `Needs attention: "${stats.weakestHabit.name}" at ${stats.weakestHabit.rate}%. Next week, consider lowering its target rather than pushing harder — a realistic 3x/week beats an abandoned 5x/week.`
      );
    }
    parts.push(`Best streak: ${stats.bestStreak} days. XP earned: ${stats.xpEarned}.`);
    parts.push(`Focus for next week: protect your strongest habit, and shrink your weakest one until it's easy to say yes to.`);
    return parts.join(" ");
  }

  private greeting(context: UserAIContext): string {
    return `Hey ${context.displayName}. I'm your growth coach — I can see your habits, streaks, and progress, so ask me anything specific: "Analyze my progress", "Create a 30-day plan", or "What should I focus on this week?"`;
  }

  private recoveryReply(context: UserAIContext): string {
    const missed = context.recentMisses;
    if (missed.length === 0 && (!context.recovery || context.recovery.tier === "on-track")) {
      return `You're actually on track right now — nothing to restart. If something specific has been hard, tell me which habit and I'll help you make it smaller.`;
    }
    const habitName = missed[0] ?? "that habit";
    return [
      `You've had a difficult few days${missed.length ? ` with ${missed.join(" and ")}` : ""} — let's not try to catch up all at once.`,
      `Restart today with the smallest version of "${habitName}" you can imagine doing — even 2 minutes counts as a completion. The goal is to break the zero, not to be perfect.`,
      `Your best streak (${context.overallStreak.best} days) is still yours; a reset doesn't erase it.`,
    ].join("\n\n");
  }

  private focusThisWeekReply(context: UserAIContext): string {
    const weakest = [...context.habits].sort((a, b) => a.completionRate30d - b.completionRate30d)[0];
    if (!weakest) {
      return `Add one habit tied to your main goal this week — you don't have enough data yet for me to point at a specific weak spot.`;
    }
    return `Focus on "${weakest.name}" this week — it's sitting at ${weakest.completionRate30d}% completion, the lowest of your active habits. Everything else looks steady, so protect those and just get one more good day on this one.`;
  }

  private consistencyReply(context: UserAIContext): string {
    return `Looking at your habits, completion tends to drop on days without a fixed routine anchor. Try attaching your least consistent habit to something you already do every day (right after coffee, right before bed) instead of relying on willpower alone. Your current weekly rate is ${context.weeklyCompletionRate}% — a fixed anchor time is usually the single biggest lever.`;
  }

  private morningRoutineReply(context: UserAIContext): string {
    return `A strong morning routine works best with 2-3 small anchors, not a long list. Based on your habits, start with just the first thing you do after waking up — keep it under 10 minutes for the first two weeks so it survives busy days. You're at Level ${context.level}, so you already have the consistency muscle for this.`;
  }

  private generalReply(context: UserAIContext, message: string): string {
    return `Got it — "${message}". Based on where you are (Level ${context.level}, ${context.overallStreak.current}-day streak), the most useful next step is usually the smallest concrete action, not a bigger plan. Want me to analyze your progress or suggest what to focus on this week?`;
  }
}
