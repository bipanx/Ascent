import { prisma } from "@/lib/prisma";
import { formatMoney } from "@/lib/money";

export interface TimelineEntry {
  time: string | null; // "HH:mm", null when no explicit time is known (sorted last)
  icon: string;
  title: string;
  type: string;
  detail?: string;
}

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function hhmm(d: Date): string {
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

// Only types whose confirm-execution result is "lifeEvent" (no other module
// backs them — see the default case in
// src/app/api/ai/capture/confirm/route.ts). HABIT_COMPLETION/TASK/
// FINANCIAL_TRANSACTION/NOTE all create a real record in their own module,
// already queried separately below — including their LifeEvent row here
// too would double-count the same activity (spec: "without duplicating the
// underlying records").
const LIFE_EVENT_ICON: Record<string, string> = {
  EVENT: "CalendarClock",
  FOOD_LOG: "UtensilsCrossed",
  HEALTH_ACTIVITY: "HeartPulse",
  WATER_LOG: "GlassWater",
  WAKE_EVENT: "Sun",
  SLEEP_EVENT: "Moon",
  MEASUREMENT: "Ruler",
};
const LIFE_EVENT_ONLY_TYPES = Object.keys(LIFE_EVENT_ICON);

/**
 * Reads (never writes, never duplicates) today's activity across every
 * module and merges it into one chronological list — Habits/Tasks/Money/
 * LifeEvent all stay the single source of truth for their own data; this
 * only reads and re-shapes what already exists (spec: "combine relevant
 * events... without duplicating the underlying records").
 */
export async function getTodayTimeline(userId: string, today: Date): Promise<TimelineEntry[]> {
  const start = startOfDay(today);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);

  const [completions, tasks, transactions, newInvestments, investmentContributions, lifeEvents] = await Promise.all([
    prisma.habitCompletion.findMany({
      where: { userId, date: { gte: start, lt: end } },
      include: { habit: { select: { name: true, icon: true } } },
    }),
    prisma.task.findMany({
      where: { userId, status: "DONE", completedAt: { gte: start, lt: end } },
    }),
    prisma.financialTransaction.findMany({
      where: { userId, date: { gte: start, lt: end } },
    }),
    prisma.investment.findMany({
      where: { userId, createdAt: { gte: start, lt: end } },
    }),
    // A contribution to an *existing* investment (e.g. a recurring SIP)
    // doesn't touch Investment.createdAt — only a fresh InvestmentValueUpdate
    // row marks it as something that happened today.
    prisma.investmentValueUpdate.findMany({
      where: { userId, createdAt: { gte: start, lt: end } },
      include: { investment: { select: { name: true } } },
    }),
    prisma.lifeEvent.findMany({
      where: { userId, status: "CONFIRMED", type: { in: LIFE_EVENT_ONLY_TYPES }, createdAt: { gte: start, lt: end } },
    }),
  ]);

  const entries: TimelineEntry[] = [];

  for (const c of completions) {
    entries.push({
      time: hhmm(c.completedAt),
      icon: c.habit.icon,
      title: c.habit.name,
      type: "HABIT_COMPLETION",
      detail: c.status === "PARTIAL" ? "Partial" : undefined,
    });
  }

  for (const t of tasks) {
    entries.push({
      time: t.completedAt ? hhmm(t.completedAt) : null,
      icon: "SquareCheck",
      title: t.title,
      type: "TASK",
    });
  }

  for (const tx of transactions) {
    entries.push({
      time: tx.time ?? null,
      icon: tx.type === "EXPENSE" ? "BanknoteArrowDown" : "BanknoteArrowUp",
      title: tx.payee ? `${tx.category} — ${tx.payee}` : tx.description || tx.category,
      type: "FINANCIAL_TRANSACTION",
      detail: `${tx.type === "EXPENSE" ? "−" : "+"}${formatMoney(tx.amount, tx.currency)}`,
    });
  }

  for (const inv of newInvestments) {
    entries.push({
      time: hhmm(inv.createdAt),
      icon: "TrendingUp",
      title: inv.name,
      type: "FINANCIAL_TRANSACTION",
      detail: `+${formatMoney(inv.amountInvested, inv.currency)}`,
    });
  }
  for (const contribution of investmentContributions) {
    entries.push({
      time: hhmm(contribution.createdAt),
      icon: "TrendingUp",
      title: contribution.investment.name,
      type: "FINANCIAL_TRANSACTION",
      detail: `+${formatMoney(contribution.newValue - contribution.previousValue)}`,
    });
  }

  for (const le of lifeEvents) {
    const meta = le.metadata as { title?: string; time?: string; quantity?: number; unit?: string } | null;
    entries.push({
      time: meta?.time ?? hhmm(le.createdAt),
      icon: LIFE_EVENT_ICON[le.type] ?? "Sparkles",
      title: meta?.title ?? le.sourceText,
      type: le.type,
      detail: meta?.quantity ? `${meta.quantity}${meta.unit ? ` ${meta.unit}` : ""}` : undefined,
    });
  }

  entries.sort((a, b) => {
    if (a.time === null && b.time === null) return 0;
    if (a.time === null) return 1;
    if (b.time === null) return -1;
    return a.time.localeCompare(b.time);
  });

  return entries;
}
