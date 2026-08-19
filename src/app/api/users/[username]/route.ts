import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/api";

type Params = { params: Promise<{ username: string }> };

/** Public profile — every field here respects the owner's privacy toggles (spec §32) unless it's their own profile. */
export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { username } = await params;

    const profile = await prisma.profile.findUnique({
      where: { username },
      include: {
        user: {
          include: {
            streak: true,
            badges: { include: { badge: true } },
            challengeParticipations: { where: { status: "COMPLETED" }, include: { challenge: true } },
            habits: { where: { status: "ACTIVE" } },
            followers: true,
            following: true,
          },
        },
      },
    });
    if (!profile) throw new ApiError(404, "Profile not found.");

    const isSelf = profile.userId === session.user.id;
    if (!profile.isPublic && !isSelf) {
      throw new ApiError(403, "This profile is private.");
    }

    const isFollowing = profile.user.followers.some((f) => f.followerId === session.user.id);

    return NextResponse.json({
      profile: {
        userId: profile.userId,
        username: profile.username,
        displayName: profile.displayName,
        bio: profile.bio,
        avatarUrl: profile.avatarUrl,
        level: profile.level,
        xp: profile.xp,
        isSelf,
        isFollowing,
        followerCount: profile.user.followers.length,
        followingCount: profile.user.following.length,
        streak:
          isSelf || profile.publicAchievements
            ? { current: profile.user.streak?.currentStreak ?? 0, best: profile.user.streak?.bestStreak ?? 0 }
            : null,
        badges:
          isSelf || profile.publicAchievements
            ? profile.user.badges.map((b) => ({ key: b.badge.key, name: b.badge.name, icon: b.badge.icon, unlockedAt: b.unlockedAt }))
            : [],
        completedChallenges:
          isSelf || profile.publicAchievements
            ? profile.user.challengeParticipations.map((p) => p.challenge.title)
            : [],
        habits:
          isSelf || profile.publicHabits
            ? profile.user.habits.map((h) => ({ name: h.name, category: h.category, currentStreak: h.currentStreak }))
            : [],
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
