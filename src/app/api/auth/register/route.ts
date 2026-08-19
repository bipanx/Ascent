import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { registerSchema } from "@/lib/validations/auth";
import { provisionNewUser } from "@/lib/provision-user";
import { createToken } from "@/lib/tokens";
import { handleApiError, ApiError } from "@/lib/api";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    if (!rateLimit(`register:${ip}`, 10, 60_000).success) {
      throw new ApiError(429, "Too many attempts. Please try again in a minute.");
    }

    const body = await req.json();
    const { name, email, password } = registerSchema.parse(body);

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ApiError(409, "An account with that email already exists.");
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: { email, passwordHash, name },
    });

    await provisionNewUser(user.id, name);

    // No email transport is wired up yet (spec §41: don't fake it) — the
    // verify link is generated for real and handed back to the client,
    // which shows it directly rather than pretending an email was sent.
    const token = await createToken("verify-email", email);

    return NextResponse.json({
      ok: true,
      verifyUrl: `/verify-email?email=${encodeURIComponent(email)}&token=${token}`,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
