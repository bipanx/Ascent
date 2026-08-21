import type { AIChatMessage, AIProvider, DailyPlanInput, MonthlyFinancialStatsInput, UserAIContext, WeeklyStatsInput } from "../types";
import type { ClassificationResult, ProposedAction } from "@/lib/validations/ai-actions";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, INVESTMENT_TYPES } from "@/lib/validations/finance";
import { formatMoney } from "@/lib/money";
import { suggestManifestation, manifestationFromTopic } from "@/lib/manifestations/suggest";

const CADENCE_PATTERN = /\bevery\s?day\b|\beveryday\b|\bevery\s(morning|night|week|evening)\b|\bdaily\b|\beach\s(day|night|morning)\b|\d+x?\s?(times?)?\s?a\s?(day|week)\b/i;
const TASK_VERB_PATTERN = /\b(submit|call|buy|pay|send|finish|attend|register|book|schedule|renew|email|mail|drop off|pick up|return)\b/i;
const DUE_PATTERN = /\b(tomorrow|today|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday|next week|by \w+)\b/i;
const CURRENCY_PATTERN = /\b(npr|rs\.?|rupees?|₹|\$|usd|dollars?)\b/i;
const SPEND_VERB_PATTERN = /\b(spent|spend|paid|pay|bought|buy|cost)\b/i;
const SAVE_VERB_PATTERN = /\b(save|saving|saved)\b(?!.*\b(salary|received|earned|got paid)\b)/i;
const INCOME_VERB_PATTERN = /\b(earned|received|got paid|got a bonus|salary (came|hit|arrived)|deposited)\b/i;
const INVEST_VERB_PATTERN = /\b(invest(ed|ing)?|put (money )?into|bought (some |a few )?(shares|stock|units))\b/i;
const AMOUNT_PATTERN = /\b(\d[\d,]*(\.\d+)?)\b/;
const GOAL_PATTERN = /\b(my goal is|i want to (achieve|become|reach|pass|get better at)|i'?m aiming to)\b/i;
const NOTE_PATTERN = /^(i feel|i think|i'?m (worried|stressed|tired|happy|proud)|today was|note:|reminder:)/i;
// Deliberately narrower than GOAL_PATTERN's "i want to become" — an explicit
// ask for a reminder/affirmation/manifestation, not just any "become"
// phrasing, so existing goal-classification behavior never regresses
// (spec P4 §36's "don't complicate what already works").
const MANIFESTATION_PATTERN = /\b(manifestation|affirmation)s?\b|\bremind (myself|me) that\b|\bgive me a reminder\b/i;

// --- AI Daily Capture (P6) clause-classification patterns -----------------
const WAKE_PATTERN = /\bwoke( up)?\b/i;
const SLEEP_PATTERN = /\bslept\b|\bwent to (bed|sleep)\b|\bfell asleep\b/i;
const DRINK_VERB_PATTERN = /\b(drank|drink)\b/i;
const WATER_UNIT_PATTERN = /\b(water|liters?|litres?|ml|glasses?|cups?)\b/i;
// "coffee of 600" — genuinely ambiguous between an amount spent and a
// quantity drunk; never guessed, always surfaced for clarification.
const AMBIGUOUS_DRINK_PATTERN = /\b(coffee|tea|juice|soda|drink)\s+(?:of|for)\s+(\d+)\b/i;
const FOOD_PATTERN = /\bate\b|\bhad (breakfast|lunch|dinner)\b/i;
const HEALTH_KEYWORD_PATTERN = /\b(gym|workout|exercis\w*|\brun\b|ran|jog\w*|yoga|walk\w*|swim\w*|meditat\w*)\b/i;
const SIP_PATTERN = /\bsip\b/i;
const TRANSFER_PATTERN = /\b(gave|sent)\s+([A-Z][a-zA-Z]*)\b/;
const MEASUREMENT_PATTERN = /\b(weigh(ed)?|weight|blood pressure|\bbp\b)\b/i;
const EVENT_PATTERN = /\bmeeting\b|\bappointment\b|\bcall with\b/i;
const COMPLETED_VERB_PATTERN = /\b(submitted|finished|attended|sent|mailed|paid|registered|booked|renewed)\b/i;

/** A time phrase within a clause ("at 6", "at 10 AM", "6:30pm") → "HH:mm", 24-hour. Bare hours with no am/pm are taken literally (matches this app's "woke up at 6" = 06:00 style examples) rather than guessed. */
function extractTime(text: string): string | undefined {
  const ampm = text.match(/\b(\d{1,2})(:(\d{2}))?\s*(am|pm)\b/i);
  if (ampm) {
    let hour = Number(ampm[1]) % 12;
    if (ampm[4].toLowerCase() === "pm") hour += 12;
    const min = ampm[3] ? Number(ampm[3]) : 0;
    return `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
  }
  const at = text.match(/\bat\s+(\d{1,2})(:(\d{2}))?\b/i);
  if (at) {
    const hour = Number(at[1]);
    const min = at[3] ? Number(at[3]) : 0;
    if (hour <= 23 && min <= 59) return `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
  }
  return undefined;
}

/** Splits a paragraph into one clause per described activity — commas not followed by a digit (so "3,000" survives) and " and " both separate clauses, on top of normal sentence breaks. */
function segmentClauses(text: string): string[] {
  const clauses: string[] = [];
  for (const sentence of text.split(/(?<=[.!?])\s+/)) {
    for (const commaPart of sentence.split(/\s*,\s*(?!\d)/)) {
      for (const andPart of commaPart.split(/\s+and\s+/i)) {
        const trimmed = andPart.trim();
        if (trimmed) clauses.push(trimmed);
      }
    }
  }
  return clauses;
}

/** Strips time phrases and generic sentence filler so what's left reads as a clean title. */
function cleanTitle(clause: string): string {
  let s = clause.replace(/\bat\s+\d{1,2}(:\d{2})?\s*(am|pm)?\b/gi, " ").replace(/\btoday\b/gi, " ").trim();
  s = s.replace(/^i\s+(have|had)\s+(a|an)?\s*/i, "");
  s = s.replace(/^(went to|go to|goes to|did|do)\s+(the|a|an)?\s*/i, "");
  s = s.replace(/^(a|an|the)\s+/i, "");
  return s.replace(/\s+/g, " ").trim();
}

function extractAmount(text: string): number | undefined {
  const m = text.match(AMOUNT_PATTERN);
  return m ? Number(m[1].replace(/,/g, "")) : undefined;
}

/** Keyword → category guess for natural-language expense/income entry (money spec §6). Undefined defaults to "Other" at execution time. */
const EXPENSE_KEYWORDS: [RegExp, (typeof EXPENSE_CATEGORIES)[number]][] = [
  [/\b(lunch|dinner|breakfast|food|restaurant|coffee|snack|grocer(y|ies))\b/i, "Food"],
  [/\b(taxi|uber|pathao|bus|fuel|petrol|gas|cab|transport)\b/i, "Transport"],
  [/\b(rent|housing|mortgage)\b/i, "Housing"],
  [/\b(bill|electricity|utility|water bill|internet bill)\b/i, "Bills"],
  [/\b(netflix|spotify|subscription|prime)\b/i, "Subscriptions"],
  [/\b(shopping|clothes|clothing|shoes)\b/i, "Shopping"],
  [/\b(tuition|course fee|textbook|school fee)\b/i, "Education"],
  [/\b(doctor|medicine|pharmacy|hospital|clinic)\b/i, "Health"],
  [/\b(movie|cinema|concert|game)\b/i, "Entertainment"],
  [/\b(flight|hotel|travel|trip|vacation)\b/i, "Travel"],
  [/\b(family|kids|children)\b/i, "Family"],
  [/\b(haircut|gym|personal care)\b/i, "Personal"],
];

const INVESTMENT_KEYWORDS: [RegExp, (typeof INVESTMENT_TYPES)[number]][] = [
  [/\bsip\b/i, "MUTUAL_FUND"],
  [/\b(stock|share)s?\b/i, "STOCK"],
  [/\bmutual fund\b/i, "MUTUAL_FUND"],
  [/\betf\b/i, "ETF"],
  [/\bbond\b/i, "BOND"],
  [/\bfixed deposit|\bfd\b/i, "FIXED_DEPOSIT"],
  [/\bgold\b/i, "GOLD"],
  [/\b(real estate|property|land)\b/i, "REAL_ESTATE"],
  [/\b(crypto|bitcoin|ethereum)\b/i, "CRYPTO"],
];

const INCOME_KEYWORDS: [RegExp, (typeof INCOME_CATEGORIES)[number]][] = [
  [/\bsalary\b/i, "Salary"],
  [/\bfreelance\b/i, "Freelance"],
  [/\bbusiness\b/i, "Business"],
  [/\bbonus\b/i, "Bonus"],
  [/\b(dividend|interest income|investment income)\b/i, "Investment Income"],
  [/\bgift\b/i, "Gift"],
];

function guessCategory<T extends string>(text: string, keywords: [RegExp, T][]): T | undefined {
  return keywords.find(([pattern]) => pattern.test(text))?.[1];
}

function titleCase(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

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

  async generateDailyPlan(context: UserAIContext, input: DailyPlanInput): Promise<string> {
    const firstName = context.displayName.split(" ")[0] || context.displayName;
    const taskCount = input.priorityTasks.length;
    const mustDoCount = input.priorityTasks.filter((t) => t.priority === "MUST_DO").length;

    const lines: string[] = [`Good morning, ${firstName} 👋`];

    if (taskCount === 0 && input.habitsDueToday === 0) {
      lines.push("Nothing urgent on your plate today — a good day to make progress on something longer-term, or just rest.");
      return lines.join(" ");
    }

    const parts: string[] = [];
    if (taskCount > 0) parts.push(`${taskCount} priority task${taskCount === 1 ? "" : "s"}`);
    if (input.habitsDueToday > 0) parts.push(`${input.habitsDueToday} habit${input.habitsDueToday === 1 ? "" : "s"} scheduled`);
    lines.push(`You have ${parts.join(" and ")} today.`);

    if (context.recovery && context.recovery.tier !== "on-track") {
      lines.push("Yesterday didn't go perfectly, and that's fine — today's goal is just to get back to one small win, not to catch up on everything at once.");
    } else if (mustDoCount >= 3) {
      lines.push("It's a busy one — your goal today is consistency, not perfection.");
    } else if (taskCount + input.habitsDueToday >= 5) {
      lines.push("Your goal today is consistency, not perfection.");
    } else {
      lines.push("A manageable day — you've got this.");
    }

    return lines.join(" ");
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

  /**
   * Deterministic, keyword-based classification (spec §6). This is
   * intentionally simple — like the rest of MockAIProvider, only the
   * "intelligence" is templated; a real model (AnthropicProvider.classify)
   * handles the nuance a rule list can't. Every branch still returns the
   * exact shape `classificationResultSchema` expects, so the trust
   * boundary in AIService.chat() behaves identically for both providers.
   */
  async classify(context: UserAIContext, history: AIChatMessage[], message: string): Promise<ClassificationResult> {
    // Replying to a check-in (spec §11) takes priority over normal
    // classification — the message is an explanation/answer in context,
    // not a fresh thing to classify.
    if (context.activeCheckIn) {
      return { classification: "GENERAL_CHAT", reply: this.checkInReply(context, message), proposedAction: null };
    }

    const text = message.trim();
    const lower = text.toLowerCase();
    const isQuestionText = /\?\s*$/.test(text) || /^(what|how|why|when|should|can|do i|am i|is it|are you|did i)\b/i.test(lower);

    // A financial *question* ("How much did I spend on food?") answers from
    // real numbers (money spec §23/§41) instead of falling into the
    // expense/income logging branches below just because it shares a verb.
    if (isQuestionText && context.financialSnapshot) {
      return { classification: "QUESTION", reply: this.financialQuestionReply(context, lower), proposedAction: null };
    }

    // Financial signals take priority over the task-verb check below —
    // "I spent 350 on lunch" shouldn't fall through just because
    // "buy"/"pay" overlap with TASK_VERB_PATTERN.
    if (CURRENCY_PATTERN.test(lower) || /\b\d+\s?(rupees?|npr)\b/.test(lower)) {
      const amount = extractAmount(lower);

      if (amount && INCOME_VERB_PATTERN.test(lower)) {
        const category = guessCategory(lower, INCOME_KEYWORDS);
        const proposedAction: ProposedAction = { actionType: "CREATE_INCOME", amount, category, description: text };
        return {
          classification: "FINANCIAL_TRANSACTION",
          reply: `I found income: NPR ${amount.toLocaleString()}${category ? ` (${category})` : ""}. Add it?`,
          proposedAction,
        };
      }

      if (INVEST_VERB_PATTERN.test(lower)) {
        if (!amount) {
          return { classification: "FINANCIAL_TRANSACTION", reply: `Got it — how much did you invest?`, proposedAction: null };
        }
        const type = guessCategory(lower, INVESTMENT_KEYWORDS);
        const name = titleCase(
          text
            .replace(/^i\s+/i, "")
            .replace(INVEST_VERB_PATTERN, "")
            .replace(/\b(npr|rs\.?|rupees?|\$|usd|dollars?)\b/gi, "")
            .replace(AMOUNT_PATTERN, "")
            .replace(/^\s*(in|on|into)\s+/i, "")
            .replace(/\s+/g, " ")
            .replace(/\.$/, "")
            .trim() || (type ? type.replace(/_/g, " ") : "Investment")
        );
        const proposedAction: ProposedAction = { actionType: "CREATE_INVESTMENT", name, amountInvested: amount, type };
        return {
          classification: "FINANCIAL_TRANSACTION",
          reply: `I found an investment: "${name}", NPR ${amount.toLocaleString()}${type ? ` (${type.replace(/_/g, " ").toLowerCase()})` : ""}. Add it?`,
          proposedAction,
        };
      }

      if (SAVE_VERB_PATTERN.test(lower)) {
        if (!amount) {
          return { classification: "FINANCIAL_GOAL", reply: `Sounds like a savings goal — how much are you aiming to save, and by when?`, proposedAction: null };
        }
        const name = titleCase(
          text
            .replace(/^i\s+want\s+to\s+/i, "")
            .replace(SAVE_VERB_PATTERN, "")
            .replace(/\b(npr|rs\.?|rupees?|\$|usd|dollars?)\b/gi, "")
            .replace(AMOUNT_PATTERN, "")
            .replace(/^\s*for\s+(an?\s+)?/i, "")
            .replace(/\s+/g, " ")
            .trim() || "Savings Goal"
        );
        const proposedAction: ProposedAction = { actionType: "CREATE_SAVINGS_GOAL", name, targetAmount: amount };
        return {
          classification: "FINANCIAL_GOAL",
          reply: `Sounds like a savings goal: "${name}" — target NPR ${amount.toLocaleString()}. Want me to create it?`,
          proposedAction,
        };
      }

      if (SPEND_VERB_PATTERN.test(lower)) {
        if (!amount) {
          return { classification: "FINANCIAL_TRANSACTION", reply: `Got it — how much did that cost?`, proposedAction: null };
        }
        const category = guessCategory(lower, EXPENSE_KEYWORDS);
        const description = titleCase(
          text
            .replace(/^i\s+/i, "")
            .replace(SPEND_VERB_PATTERN, "")
            .replace(/\b(npr|rs\.?|rupees?|\$|usd|dollars?)\b/gi, "")
            .replace(AMOUNT_PATTERN, "")
            .replace(/^\s*(on|for)\s+/i, "")
            .replace(/\s+/g, " ")
            .replace(/\.$/, "")
            .trim() || (category ?? "Expense")
        );
        const proposedAction: ProposedAction = { actionType: "CREATE_EXPENSE", amount, category, description };
        return {
          classification: "FINANCIAL_TRANSACTION",
          reply: `I found an expense: ${category ?? "Uncategorized"}, NPR ${amount.toLocaleString()}, "${description}". Add it?`,
          proposedAction,
        };
      }
    }

    if (MANIFESTATION_PATTERN.test(lower)) {
      const stripped = text
        .replace(/^(can you |could you |please )?(give me an?|i want an?)\s+(manifestation|affirmation|reminder)\s*(about|for|on|that)?\s*/i, "")
        .replace(/^remind (myself|me) that\s*/i, "")
        .trim();
      // A first-person remainder ("...that I am capable of hard things")
      // reworks cleanly through suggestManifestation's sentence-level
      // patterns; a bare topic ("...about discipline") doesn't, since
      // those patterns expect a verb phrase, not a noun.
      const content = /^i\b/i.test(stripped) ? suggestManifestation(stripped) : manifestationFromTopic(stripped || text);
      const proposedAction: ProposedAction = { actionType: "CREATE_MANIFESTATION", content };
      return {
        classification: "MANIFESTATION",
        reply: `Here's a reminder you could use:\n\n"${content}"\n\nSave this manifestation?`,
        proposedAction,
      };
    }

    if (GOAL_PATTERN.test(lower)) {
      const title = titleCase(text.replace(GOAL_PATTERN, "").replace(/^to\s+/i, "").trim() || text);
      const proposedAction: ProposedAction = { actionType: "CREATE_GOAL", title };
      return {
        classification: "GOAL",
        reply: `That sounds like a goal: "${title}". Want me to add it so you can attach habits and tasks to it?`,
        proposedAction,
      };
    }

    if (CADENCE_PATTERN.test(lower)) {
      const name = titleCase(
        text
          .replace(/^i want to\s+/i, "")
          .replace(CADENCE_PATTERN, "")
          .replace(/\bfor \d+\s?(minutes?|mins?|hours?)\b/i, "")
          .trim() || text
      );
      const proposedAction: ProposedAction = { actionType: "CREATE_HABIT", name };
      return {
        classification: "HABIT",
        reply: `Sounds like a habit you want to build: "${name}". Want me to set it up?`,
        proposedAction,
      };
    }

    if (TASK_VERB_PATTERN.test(lower) || DUE_PATTERN.test(lower)) {
      const title = titleCase(text.replace(/^i need to\s+|^i have to\s+/i, "").replace(/\.$/, "").trim());
      const proposedAction: ProposedAction = { actionType: "CREATE_TASK", title };
      return {
        classification: "TASK",
        reply: `I've noted this as a task: "${title}". Want me to add it to your task list?`,
        proposedAction,
      };
    }

    if (/\?\s*$/.test(text) || /^(what|how|why|when|should|can|do i|am i|is it|are you)\b/i.test(lower)) {
      return { classification: "QUESTION", reply: await this.chat(context, history, message), proposedAction: null };
    }

    if (NOTE_PATTERN.test(lower)) {
      return { classification: "NOTE", reply: "Got it — noted.", proposedAction: null };
    }

    return { classification: "GENERAL_CHAT", reply: await this.chat(context, history, message), proposedAction: null };
  }

  /**
   * AI Daily Capture (P6): decomposes a free-form paragraph into one item
   * per clause. Real, load-bearing logic — not a stub — since AI_PROVIDER
   * defaults to "mock" for local dev and this is the only implementation
   * exercised without an Anthropic key. Every clause produces *something*
   * (the final fallback is a low-confidence NOTE) — nothing is ever
   * silently dropped here; dropping only happens later, in
   * AIService.captureDay, for items that fail captureItemSchema validation.
   */
  async extractLifeEvents(context: UserAIContext, text: string): Promise<unknown[]> {
    return segmentClauses(text).map((clause) => this.classifyClause(context, clause));
  }

  private classifyClause(context: UserAIContext, clause: string): Record<string, unknown> {
    const lower = clause.toLowerCase();
    const time = extractTime(clause);

    if (WAKE_PATTERN.test(lower)) {
      return { type: "WAKE_EVENT", sourceText: clause, confidence: 0.9, title: "Woke up", time };
    }
    if (SLEEP_PATTERN.test(lower)) {
      return { type: "SLEEP_EVENT", sourceText: clause, confidence: 0.85, title: "Slept", time };
    }

    if (DRINK_VERB_PATTERN.test(lower) && WATER_UNIT_PATTERN.test(lower)) {
      const quantity = extractAmount(clause) ?? 1;
      const unitMatch = lower.match(/\b(ml|l|liters?|litres?|glasses?|cups?)\b/i);
      let unit: "ml" | "L" | "glasses" | "cups" = "L";
      if (unitMatch) {
        const u = unitMatch[1].toLowerCase();
        if (u === "ml") unit = "ml";
        else if (u.startsWith("glass")) unit = "glasses";
        else if (u.startsWith("cup")) unit = "cups";
      }
      return { type: "WATER_LOG", sourceText: clause, confidence: 0.85, title: "Water", quantity, unit };
    }

    const ambiguousDrink = clause.match(AMBIGUOUS_DRINK_PATTERN);
    if (ambiguousDrink) {
      const noun = titleCase(ambiguousDrink[1]);
      const amount = Number(ambiguousDrink[2]);
      return {
        type: "FINANCIAL_TRANSACTION",
        sourceText: clause,
        confidence: 0.5,
        needsClarification: true,
        subType: "EXPENSE",
        title: noun,
        amount,
        category: "Food",
        clarificationOptions: [
          { label: `NPR ${amount.toLocaleString()} expense`, resolvedType: "FINANCIAL_TRANSACTION", patch: { subType: "EXPENSE", amount, category: "Food", needsClarification: false } },
          { label: `${amount} ml`, resolvedType: "WATER_LOG", patch: { title: noun, quantity: amount, unit: "ml", needsClarification: false } },
          { label: "Something else", resolvedType: "NOTE", patch: { content: clause, needsClarification: false } },
        ],
      };
    }

    if (FOOD_PATTERN.test(lower)) {
      const quantity = extractAmount(clause);
      const title = titleCase(clause.replace(/^i\s+/i, "").replace(FOOD_PATTERN, "").replace(AMOUNT_PATTERN, "").trim() || "Food");
      return { type: "FOOD_LOG", sourceText: clause, confidence: 0.8, title, quantity, unit: quantity ? "pieces" : undefined };
    }

    if (HEALTH_KEYWORD_PATTERN.test(lower)) {
      // Only ever a name-guess — buildUserContext's habits[] has no ids.
      // AIService.captureDay re-resolves/verifies this against a real,
      // owned Habit row afterward, downgrading to HEALTH_ACTIVITY if it
      // can't be verified — never trusted as-is.
      const matchedHabit = context.habits.find((h) => lower.includes(h.name.toLowerCase()) || h.name.toLowerCase().split(/\s+/).some((tok) => tok.length >= 3 && lower.includes(tok)));
      if (matchedHabit) {
        return { type: "HABIT_COMPLETION", sourceText: clause, confidence: 0.75, title: matchedHabit.name, status: "DONE", time };
      }
      return { type: "HEALTH_ACTIVITY", sourceText: clause, confidence: 0.65, title: titleCase(cleanTitle(clause)), time };
    }

    if (SIP_PATTERN.test(lower)) {
      const amount = extractAmount(clause);
      return {
        type: "FINANCIAL_TRANSACTION",
        sourceText: clause,
        confidence: amount ? 0.85 : 0.5,
        needsClarification: !amount,
        subType: "INVESTMENT",
        title: "SIP",
        amount,
        investmentType: "MUTUAL_FUND",
      };
    }

    const transfer = clause.match(TRANSFER_PATTERN);
    if (transfer) {
      const payee = transfer[2];
      const amount = extractAmount(clause);
      return {
        type: "FINANCIAL_TRANSACTION",
        sourceText: clause,
        confidence: amount ? 0.85 : 0.5,
        needsClarification: !amount,
        subType: "TRANSFER",
        title: `Gave ${payee}`,
        amount,
        category: "Transfer",
        payee,
      };
    }

    if (CURRENCY_PATTERN.test(lower) || AMOUNT_PATTERN.test(lower)) {
      if (INCOME_VERB_PATTERN.test(lower)) {
        const amount = extractAmount(clause);
        const category = guessCategory(lower, INCOME_KEYWORDS);
        return { type: "FINANCIAL_TRANSACTION", sourceText: clause, confidence: amount ? 0.8 : 0.5, needsClarification: !amount, subType: "INCOME", title: titleCase(cleanTitle(clause)), amount, category };
      }
      if (INVEST_VERB_PATTERN.test(lower)) {
        const amount = extractAmount(clause);
        const investmentType = guessCategory(lower, INVESTMENT_KEYWORDS);
        const title = titleCase(clause.replace(INVEST_VERB_PATTERN, "").replace(AMOUNT_PATTERN, "").trim() || "Investment");
        return { type: "FINANCIAL_TRANSACTION", sourceText: clause, confidence: amount ? 0.8 : 0.5, needsClarification: !amount, subType: "INVESTMENT", title, amount, investmentType };
      }
      if (SPEND_VERB_PATTERN.test(lower)) {
        const amount = extractAmount(clause);
        const category = guessCategory(lower, EXPENSE_KEYWORDS);
        const title = titleCase(clause.replace(SPEND_VERB_PATTERN, "").replace(AMOUNT_PATTERN, "").trim() || (category ?? "Expense"));
        return { type: "FINANCIAL_TRANSACTION", sourceText: clause, confidence: amount ? 0.75 : 0.5, needsClarification: !amount, subType: "EXPENSE", title, amount, category };
      }
    }

    if (MEASUREMENT_PATTERN.test(lower)) {
      const value = extractAmount(clause);
      return { type: "MEASUREMENT", sourceText: clause, confidence: value !== undefined ? 0.7 : 0.4, needsClarification: value === undefined, title: "Weight", value: value ?? 0 };
    }

    if (EVENT_PATTERN.test(lower)) {
      return { type: "EVENT", sourceText: clause, confidence: 0.75, title: titleCase(cleanTitle(clause)), time };
    }

    if (TASK_VERB_PATTERN.test(lower) || DUE_PATTERN.test(lower)) {
      const completed = COMPLETED_VERB_PATTERN.test(lower);
      const title = titleCase(clause.replace(/^i (need to|have to)\s+/i, "").replace(/\.$/, "").trim());
      return { type: "TASK", sourceText: clause, confidence: 0.6, title, completed };
    }

    // Nothing matched — never dropped, just degraded to a low-confidence
    // note so it's still visible (and removable) on the review screen.
    return { type: "NOTE", sourceText: clause, confidence: 0.4, content: clause };
  }

  async generateMonthlyFinancialReview(context: UserAIContext, stats: MonthlyFinancialStatsInput): Promise<string> {
    const parts: string[] = [];
    parts.push(`Income: ${formatMoney(stats.income)}. Expenses: ${formatMoney(stats.expenses)}. Saved: ${formatMoney(stats.saved)}.`);
    if (stats.topCategory && stats.topCategoryAmount) {
      parts.push(`Your top spending category was ${stats.topCategory} at ${formatMoney(stats.topCategoryAmount)}.`);
    }
    if (stats.savingsGoalProgress !== null) parts.push(`Your active savings goal is ${stats.savingsGoalProgress}% complete.`);
    if (stats.invested > 0) parts.push(`Investment portfolio: ${formatMoney(stats.invested)} (${stats.investmentReturnPercent >= 0 ? "+" : ""}${stats.investmentReturnPercent}% return).`);
    return parts.join(" ");
  }

  /**
   * Answers a financial question from context.financialSnapshot — real,
   * backend-calculated numbers only (money spec §41); this never invents a
   * figure. context.financialSnapshot is only ever set when the message
   * matched a financial-question pattern (src/lib/ai/finance-intent.ts).
   */
  private financialQuestionReply(context: UserAIContext, lower: string): string {
    const snap = context.financialSnapshot;
    if (!snap) return this.generalReply(context, lower);
    const c = snap.currency;

    if (/net worth/.test(lower)) {
      return `Your current net worth is ${formatMoney(snap.netWorth, c)}.`;
    }
    if (/invest/.test(lower)) {
      return snap.investmentValue > 0
        ? `Your investments are currently worth ${formatMoney(snap.investmentValue, c)}, a ${snap.investmentReturnPercent >= 0 ? "+" : ""}${snap.investmentReturnPercent}% return overall.`
        : `You haven't recorded any investments yet.`;
    }
    if (/budget/.test(lower)) {
      return snap.budget.total > 0
        ? `You've used ${formatMoney(snap.budget.spent, c)} of your ${formatMoney(snap.budget.total, c)} budget this month (${snap.budget.percentUsed}%).`
        : `You don't have any budgets set up yet.`;
    }
    if (/emergency fund|saving/.test(lower)) {
      const goal = snap.savingsGoals[0];
      return goal
        ? `"${goal.name}" is at ${formatMoney(goal.currentAmount, c)} of ${formatMoney(goal.targetAmount, c)} (${goal.percentComplete}%). You've saved ${formatMoney(snap.savedThisMonth, c)} this month.`
        : `You haven't set up a savings goal yet. You've saved ${formatMoney(snap.savedThisMonth, c)} this month.`;
    }
    if (/most|top/.test(lower) && snap.topSpending.length) {
      const top = snap.topSpending[0];
      return `You spent the most on ${top.category} — ${formatMoney(top.amount, c)}, ${top.percentOfTotal}% of this month's spending.`;
    }
    if (/spen(d|t|ding)/.test(lower)) {
      return `You've spent ${formatMoney(snap.spentThisMonth, c)} this month.`;
    }

    return `This month: income ${formatMoney(snap.incomeThisMonth, c)}, spent ${formatMoney(snap.spentThisMonth, c)}, saved ${formatMoney(snap.savedThisMonth, c)}. Investments are worth ${formatMoney(snap.investmentValue, c)}.`;
  }

  private checkInReply(context: UserAIContext, message: string): string {
    const lower = message.toLowerCase();
    if (/\b(busy|meeting|forgot|couldn'?t|didn'?t have time|no time|tired|sick|later)\b/.test(lower)) {
      return `No problem, ${context.displayName} — that happens. Want to try again later today, or move it to tomorrow instead?`;
    }
    return `Thanks for letting me know. Want me to help you fit it in later today, or would moving it to tomorrow work better?`;
  }

  private generalReply(context: UserAIContext, message: string): string {
    return `Got it — "${message}". Based on where you are (Level ${context.level}, ${context.overallStreak.current}-day streak), the most useful next step is usually the smallest concrete action, not a bigger plan. Want me to analyze your progress or suggest what to focus on this week?`;
  }
}
