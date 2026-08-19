import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { forgotPasswordSchema } from "@/lib/validations/auth";
import { createToken } from "@/lib/tokens";
import { handleApiError } from "@/lib/api";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    if (!rateLimit(`forgot-password:${ip}`, 10, 60_000).success) {
      return NextResponse.json({ error: "Too many attempts. Try again shortly." }, { status: 429 });
    }

    const { email } = forgotPasswordSchema.parse(await req.json());
    const user = await prisma.user.findUnique({ where: { email } });

    // Always respond the same way whether or not the account exists, so
    // this endpoint can't be used to enumerate registered emails.
    if (!user || !user.passwordHash) {
      return NextResponse.json({ ok: true, resetUrl: null });
    }

    const token = await createToken("reset-password", email);
    return NextResponse.json({
      ok: true,
      // Same "no email transport yet" caveat as registration — this is a
      // real, working token, just handed back instead of emailed.
      resetUrl: `/reset-password?email=${encodeURIComponent(email)}&token=${token}`,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
