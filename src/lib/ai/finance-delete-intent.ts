import { prisma } from "@/lib/prisma";
import { formatMoney } from "@/lib/money";

export type DeletableRecordType = "EXPENSE" | "INCOME" | "SAVINGS_GOAL" | "INVESTMENT";

export interface DeleteMatch {
  recordType: DeletableRecordType;
  id: string;
  label: string;
}

const DELETE_VERB = /\b(delete|remove|cancel|get rid of)\b/i;

// Checked in this order — "savings goal"/"investment" are more specific
// phrases than the bare "expense"/"spend" fallback, so they're tried first.
const TYPE_HINTS: [RegExp, DeletableRecordType][] = [
  [/\bsaving(s)?\s*goal\b|\bsavings\b/i, "SAVINGS_GOAL"],
  [/\binvest(ment|ed|ing)?\b|\bstock\b|\bmutual fund\b|\betf\b|\bcrypto\b|\bbond\b/i, "INVESTMENT"],
  [/\bincome\b|\bsalary\b|\bearning(s)?\b/i, "INCOME"],
  [/\bexpense\b|\bspending\b|\bspend\b/i, "EXPENSE"],
];

const NOISE_PATTERN =
  /\bsaving(s)?\s*goal\b|\bsavings\b|\binvestment\b|\bincome\b|\bexpense\b|\bspending\b|\bentry\b|\brecord\b/gi;

const RECORD_LABEL: Record<DeletableRecordType, string> = {
  EXPENSE: "an expense",
  INCOME: "an income entry",
  SAVINGS_GOAL: "a savings goal",
  INVESTMENT: "an investment",
};

export function recordTypeLabel(recordType: DeletableRecordType): string {
  return RECORD_LABEL[recordType];
}

/**
 * Detects "delete/remove my X" phrasing (spec — the Money↔Coach "also
 * remove from there" half) and pulls out what to search for. Deliberately
 * scoped to *financial* deletions only (money spec §6's category is the
 * only one this Money↔Coach connection covers) — a message like "remove
 * this from my to-do list" has no financial hint word, so it returns null
 * and falls through to normal classification untouched.
 */
export function parseDeleteIntent(message: string): { recordType: DeletableRecordType; term: string } | null {
  if (!DELETE_VERB.test(message)) return null;

  const hint = TYPE_HINTS.find(([pattern]) => pattern.test(message));
  if (!hint) return null;

  const term = message
    .replace(DELETE_VERB, " ")
    .replace(/\b(my|the|this|that|a|an|please|can you|could you)\b/gi, " ")
    .replace(NOISE_PATTERN, " ")
    .replace(/[.!?]+$/, "")
    .replace(/\s+/g, " ")
    .trim();

  return { recordType: hint[1], term };
}

/**
 * Resolves an intent to a real, user-owned record. Matches by substring
 * over the most recent rows in application code rather than a DB
 * `contains` filter — SQLite's `contains` is case-sensitive, and this
 * needs to forgive "netflix" vs "Netflix".
 */
export async function findDeleteMatch(userId: string, recordType: DeletableRecordType, term: string): Promise<DeleteMatch | null> {
  const needle = term.toLowerCase();
  if (!needle) return null;

  if (recordType === "EXPENSE" || recordType === "INCOME") {
    const rows = await prisma.financialTransaction.findMany({
      where: { userId, type: recordType },
      orderBy: { date: "desc" },
      take: 50,
    });
    const match = rows.find((r) => r.description?.toLowerCase().includes(needle) || r.category.toLowerCase().includes(needle));
    if (!match) return null;
    return { recordType, id: match.id, label: `${match.description || match.category} — ${formatMoney(match.amount, match.currency)}` };
  }

  if (recordType === "SAVINGS_GOAL") {
    const rows = await prisma.savingsGoal.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 50 });
    const match = rows.find((r) => r.name.toLowerCase().includes(needle));
    if (!match) return null;
    return { recordType, id: match.id, label: `${match.name} — ${formatMoney(match.currentAmount)} / ${formatMoney(match.targetAmount)}` };
  }

  const rows = await prisma.investment.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 50 });
  const match = rows.find((r) => r.name.toLowerCase().includes(needle));
  if (!match) return null;
  return { recordType, id: match.id, label: `${match.name} — ${formatMoney(match.currentValue, match.currency)}` };
}
