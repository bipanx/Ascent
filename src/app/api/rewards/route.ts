import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError } from "@/lib/api";
import { getXPProgress } from "@/lib/gamification";

export async function GET() {
  try {
    const session = await requireSession();
    const userId = session.user.id;

    const [profile, allBadges, unlockedBadges, xpHistory, coinHistory] = await Promise.all([
      prisma.profile.findUniqueOrThrow({ where: { userId } }),
      prisma.badge.findMany({ orderBy: { category: "asc" } }),
      prisma.userBadge.findMany({ where: { userId } }),
      prisma.xPTransaction.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 20 }),
      prisma.coinTransaction.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 20 }),
    ]);

    const unlockedByBadgeId = new Map(unlockedBadges.map((b) => [b.badgeId, b.unlockedAt]));

    return NextResponse.json({
      profile: {
        level: profile.level,
        xp: profile.xp,
        coins: profile.coins,
        xpProgress: getXPProgress(profile.xp),
      },
      badges: allBadges.map((b) => ({
        id: b.id,
        key: b.key,
        name: b.name,
        description: b.description,
        icon: b.icon,
        category: b.category,
        unlocked: unlockedByBadgeId.has(b.id),
        unlockedAt: unlockedByBadgeId.get(b.id) ?? null,
      })),
      xpHistory,
      coinHistory,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
