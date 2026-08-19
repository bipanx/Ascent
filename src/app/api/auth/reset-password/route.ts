import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { resetPasswordSchema } from "@/lib/validations/auth";
import { consumeToken } from "@/lib/tokens";
import { handleApiError, ApiError } from "@/lib/api";

export async function POST(req: NextRequest) {
  try {
    const { email, token, password } = resetPasswordSchema.parse(await req.json());

    const valid = await consumeToken("reset-password", email, token);
    if (!valid) throw new ApiError(400, "That reset link is invalid or has expired.");

    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.user.update({ where: { email }, data: { passwordHash } });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
