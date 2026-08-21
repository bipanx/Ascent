import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { transactionUpdateSchema } from "@/lib/validations/finance";

type Params = { params: Promise<{ id: string }> };

async function loadOwnedTransaction(userId: string, id: string) {
  const transaction = await prisma.financialTransaction.findFirst({ where: { id, userId } });
  if (!transaction) throw new ApiError(404, "Transaction not found.");
  return transaction;
}

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const transaction = await loadOwnedTransaction(session.user.id, id);
    return NextResponse.json({ transaction });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    await loadOwnedTransaction(session.user.id, id);

    const data = transactionUpdateSchema.parse(await req.json());
    const updateData: Prisma.FinancialTransactionUncheckedUpdateInput = { ...data };
    const transaction = await prisma.financialTransaction.update({ where: { id }, data: updateData });
    return NextResponse.json({ transaction });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    await loadOwnedTransaction(session.user.id, id);
    await prisma.financialTransaction.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
