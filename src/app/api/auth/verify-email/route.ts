import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { consumeToken } from "@/lib/tokens";
import { handleApiError, ApiError } from "@/lib/api";

const schema = z.object({ email: z.string().email(), token: z.string().min(1) });

export async function POST(req: NextRequest) {
  try {
    const { email, token } = schema.parse(await req.json());
    const valid = await consumeToken("verify-email", email, token);
    if (!valid) throw new ApiError(400, "That verification link is invalid or has expired.");

    await prisma.user.update({
      where: { email },
      data: { emailVerified: new Date() },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
