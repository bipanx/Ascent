import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError } from "@/lib/api";
import { isCurrentlyEligible } from "@/lib/manifestations/eligibility";

/** "Show random" (spec §13) — never returns a Paused/Archived/expired manifestation. */
export async function POST() {
  try {
    const session = await requireSession();
    const now = new Date();

    const candidates = await prisma.manifestation.findMany({ where: { userId: session.user.id, status: "ACTIVE" } });
    const eligible = candidates.filter((m) => isCurrentlyEligible(m, now));
    if (eligible.length === 0) return NextResponse.json({ manifestation: null });

    const manifestation = eligible[Math.floor(Math.random() * eligible.length)];
    return NextResponse.json({ manifestation });
  } catch (error) {
    return handleApiError(error);
  }
}
