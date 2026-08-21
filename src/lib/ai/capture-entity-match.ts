import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

/**
 * AI Daily Capture (P6) entity resolution. Mirrors the established pattern
 * in finance-delete-intent.ts / habit-adjust-intent.ts: a model can only
 * ever refer to something by name (buildUserContext deliberately omits
 * ids), so matching a real, already-owned record is always done here,
 * server-side, against the user's own data — never trusted from the
 * provider. No fuzzy-matching library exists in this project; plain
 * substring/token matching is the established convention, kept here too.
 */

function tokenize(s: string): string[] {
  return s
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);
}

function overlaps(a: string, b: string): boolean {
  const aLower = a.toLowerCase();
  const bLower = b.toLowerCase();
  if (aLower.includes(bLower) || bLower.includes(aLower)) return true;
  const aTokens = new Set(tokenize(a));
  return tokenize(b).some((t) => aTokens.has(t));
}

export interface MatchedHabit {
  id: string;
  label: string;
}

/** Finds a real, ACTIVE habit the given title plausibly refers to (e.g. "gym" → "Morning Workout"). */
export async function matchHabit(userId: string, title: string): Promise<MatchedHabit | null> {
  const habits = await prisma.habit.findMany({ where: { userId, status: "ACTIVE" } });
  const candidates = habits.filter((h) => overlaps(title, h.name));
  if (candidates.length === 0) return null;
  // Most-recently-completed wins ties — the more "live" habit is the more likely match.
  candidates.sort((a, b) => (b.lastCompletedAt?.getTime() ?? 0) - (a.lastCompletedAt?.getTime() ?? 0));
  return { id: candidates[0].id, label: candidates[0].name };
}

export interface MatchedInvestment {
  id: string;
  label: string;
  name: string;
}

/** Finds a real investment the given title plausibly refers to (e.g. "SIP" → an existing mutual-fund SIP row). */
export async function resolveInvestmentTarget(userId: string, title: string): Promise<MatchedInvestment | null> {
  const investments = await prisma.investment.findMany({ where: { userId }, take: 50, orderBy: { updatedAt: "desc" } });
  const isSip = /\bsip\b/i.test(title);
  const candidates = investments.filter((inv) => overlaps(title, inv.name) || (isSip && inv.name.toLowerCase().includes("sip")));
  if (candidates.length === 0) return null;
  const match = candidates[0];
  return { id: match.id, label: match.name, name: match.name };
}

const RECURRING_LOOKBACK_DAYS = 7;
const RECURRING_THRESHOLD = 5;

function normalizeTitle(title: string): string {
  return title.trim().toLowerCase();
}

/**
 * "You've logged X frequently — turn it into a habit?" (spec's recurring
 * pattern detection). Computed synchronously right after a capture-confirm
 * write, same spirit as badge evaluation inside completeHabit() — not a
 * cron/background job. Only ever *proposes* (a PROPOSED CREATE_HABIT
 * AIAction, reusing the app's existing propose→confirm flow end to end) —
 * never creates a habit automatically.
 */
export async function detectRecurringPattern(userId: string, item: { type: string; title: string }): Promise<void> {
  const alreadyTracked = await matchHabit(userId, item.title);
  if (alreadyTracked) return; // already a habit — nothing to suggest

  const since = new Date();
  since.setDate(since.getDate() - RECURRING_LOOKBACK_DAYS);
  const recent = await prisma.lifeEvent.findMany({
    where: { userId, status: "CONFIRMED", type: item.type, createdAt: { gte: since } },
    select: { metadata: true },
  });

  const normalized = normalizeTitle(item.title);
  const count = recent.filter((r) => {
    const meta = r.metadata as { title?: string } | null;
    return !!meta?.title && normalizeTitle(meta.title) === normalized;
  }).length;
  if (count < RECURRING_THRESHOLD) return;

  const existingProposals = await prisma.aIAction.findMany({
    where: { userId, status: "PROPOSED", actionType: "CREATE_HABIT" },
    select: { payload: true },
  });
  const alreadyProposed = existingProposals.some((p) => {
    const payload = p.payload as { name?: string } | null;
    return !!payload?.name && normalizeTitle(payload.name) === normalized;
  });
  if (alreadyProposed) return;

  await prisma.aIAction.create({
    data: {
      userId,
      conversationId: null,
      actionType: "CREATE_HABIT",
      payload: { actionType: "CREATE_HABIT", name: item.title } as unknown as Prisma.InputJsonValue,
      status: "PROPOSED",
    },
  });
}
