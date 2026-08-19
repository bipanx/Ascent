import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { XP_RULES, getLevelForXP, didLevelUp } from "@/lib/gamification";
import { NotificationService } from "@/lib/notifications/service";

type Params = { params: Promise<{ id: string }> };

/** One check-in per participant per day — a lightweight daily progress tick, separate from habit completions. */
export async function POST(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;

    const result = await prisma.$transaction(async (tx) => {
      const challenge = await tx.challenge.findUnique({ where: { id } });
      if (!challenge) throw new ApiError(404, "Challenge not found.");

      const participant = await tx.challengeParticipant.findUnique({
        where: { challengeId_userId: { challengeId: id, userId: session.user.id } },
      });
      if (!participant || participant.status !== "ACTIVE") {
        throw new ApiError(400, "Join this challenge before checking in.");
      }
      if (participant.daysCompleted >= challenge.durationDays) {
        throw new ApiError(409, "You've already completed this challenge.");
      }

      const daysCompleted = participant.daysCompleted + 1;
      const progress = Math.min(100, Math.round((daysCompleted / challenge.durationDays) * 100));
      const isComplete = daysCompleted >= challenge.durationDays;

      await tx.challengeParticipant.update({
        where: { challengeId_userId: { challengeId: id, userId: session.user.id } },
        data: {
          daysCompleted,
          progress,
          status: isComplete ? "COMPLETED" : "ACTIVE",
          completedAt: isComplete ? new Date() : null,
        },
      });

      let xpAwarded = 5; // small per-check-in XP to keep daily engagement rewarding
      let coinsAwarded = 1;
      if (isComplete) {
        xpAwarded += XP_RULES.CHALLENGE_COMPLETION.xp;
        coinsAwarded += XP_RULES.CHALLENGE_COMPLETION.coins;
      }

      await tx.xPTransaction.create({
        data: { userId: session.user.id, amount: xpAwarded, reason: `Challenge check-in: ${challenge.title}`, sourceType: "CHALLENGE", sourceId: id },
      });
      await tx.coinTransaction.create({
        data: { userId: session.user.id, amount: coinsAwarded, reason: `Challenge check-in: ${challenge.title}`, sourceType: "CHALLENGE", sourceId: id },
      });

      const profile = await tx.profile.findUniqueOrThrow({ where: { userId: session.user.id } });
      const newXP = profile.xp + xpAwarded;
      const leveledUp = didLevelUp(profile.xp, newXP);
      await tx.profile.update({
        where: { userId: session.user.id },
        data: { xp: newXP, coins: profile.coins + coinsAwarded, level: getLevelForXP(newXP).level },
      });

      return { challenge, progress, daysCompleted, isComplete, leveledUp };
    });

    if (result.isComplete) {
      await NotificationService.notify(
        session.user.id,
        "ACHIEVEMENT",
        `Challenge complete: ${result.challenge.title}`,
        `You finished all ${result.challenge.durationDays} days. Nicely done.`,
        "/challenges"
      );
    }

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
