import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { accountInputSchema } from "@/lib/validations/finance";

type Params = { params: Promise<{ id: string }> };

async function loadOwnedAccount(userId: string, id: string) {
  const account = await prisma.financialAccount.findFirst({ where: { id, userId } });
  if (!account) throw new ApiError(404, "Account not found.");
  return account;
}

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    await loadOwnedAccount(session.user.id, id);
    const data = accountInputSchema.partial().parse(await req.json());
    const updateData: Prisma.FinancialAccountUncheckedUpdateInput = { ...data };
    const account = await prisma.financialAccount.update({ where: { id }, data: updateData });
    return NextResponse.json({ account });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    await loadOwnedAccount(session.user.id, id);
    await prisma.financialAccount.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
