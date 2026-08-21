import { prisma } from "@/lib/prisma";

/** ACTIVE, started, not expired — the "Show random" pool (spec §13) and the base filter for the dashboard pool (spec §20-21). */
export function isCurrentlyEligible(m: { status: string; startDate: Date; endDate: Date | null }, now: Date): boolean {
  if (m.status !== "ACTIVE") return false;
  if (m.startDate > now) return false;
  if (m.endDate && m.endDate < now) return false;
  return true;
}

/** Whether enough time has passed since it last surfaced, per its own frequency. NEVER is handled by the caller (never in the dashboard pool at all). */
function isDueByFrequency(frequency: string, lastShownAt: Date | null, now: Date): boolean {
  if (!lastShownAt) return true;
  const hoursSince = (now.getTime() - lastShownAt.getTime()) / 3_600_000;
  switch (frequency) {
    case "DAILY":
      return hoursSince >= 20; // ~once/day, tolerant of the user visiting at a slightly different time each day
    case "WEEKLY":
      return hoursSince >= 24 * 6;
    case "OCCASIONAL":
      return hoursSince >= 24 * 3;
    default:
      return false;
  }
}

/**
 * Picks at most one manifestation to surface on the Today dashboard (spec
 * §20-21), respecting status/startDate/endDate/frequency, and records that
 * it was shown so the same one doesn't reappear on every page load. Prefers
 * never-shown manifestations, then the least-recently-shown one, so a
 * user's whole collection rotates through instead of favoring the newest.
 */
export async function pickDashboardManifestation(userId: string, now: Date = new Date()) {
  const candidates = await prisma.manifestation.findMany({
    where: {
      userId,
      status: "ACTIVE",
      frequency: { not: "NEVER" },
      startDate: { lte: now },
      OR: [{ endDate: null }, { endDate: { gte: now } }],
    },
  });

  const eligible = candidates
    .filter((m) => isDueByFrequency(m.frequency, m.lastShownAt, now))
    .sort((a, b) => (a.lastShownAt?.getTime() ?? 0) - (b.lastShownAt?.getTime() ?? 0));

  const picked = eligible[0];
  if (!picked) return null;

  // Best-effort — a failed "mark as shown" shouldn't break the dashboard response.
  await prisma.manifestation.update({ where: { id: picked.id }, data: { lastShownAt: now } }).catch(() => {});

  return picked;
}
