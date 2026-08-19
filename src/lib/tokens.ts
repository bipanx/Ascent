import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";

/**
 * Verification tokens reuse Auth.js's `VerificationToken` table (identifier
 * + token + expires) for both email verification and password reset,
 * distinguished by an identifier prefix. This avoids a second table for
 * what is structurally the same "one-time, expiring, email-scoped token"
 * concern.
 */
type TokenPurpose = "verify-email" | "reset-password";

function identifierFor(purpose: TokenPurpose, email: string) {
  return `${purpose}:${email.toLowerCase()}`;
}

const TOKEN_TTL_MS = 1000 * 60 * 60; // 1 hour

export async function createToken(purpose: TokenPurpose, email: string) {
  const identifier = identifierFor(purpose, email);
  // Invalidate any previous outstanding tokens for this purpose+email.
  await prisma.verificationToken.deleteMany({ where: { identifier } });
  const token = randomBytes(32).toString("hex");
  await prisma.verificationToken.create({
    data: { identifier, token, expires: new Date(Date.now() + TOKEN_TTL_MS) },
  });
  return token;
}

export async function consumeToken(purpose: TokenPurpose, email: string, token: string) {
  const identifier = identifierFor(purpose, email);
  const record = await prisma.verificationToken.findUnique({
    where: { identifier_token: { identifier, token } },
  });
  if (!record) return false;
  await prisma.verificationToken.delete({ where: { identifier_token: { identifier, token } } });
  if (record.expires < new Date()) return false;
  return true;
}
