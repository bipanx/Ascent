import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { requireSession, handleApiError, ApiError } from "@/lib/api";
import { investmentUpdateSchema } from "@/lib/validations/finance";
import { computeGain } from "@/lib/finance/investments";

type Params = { params: Promise<{ id: string }> };

async function loadOwnedInvestment(userId: string, id: string) {
  const investment = await prisma.investment.findFirst({ where: { id, userId } });
  if (!investment) throw new ApiError(404, "Investment not found.");
  return investment;
}

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const investment = await loadOwnedInvestment(session.user.id, id);
    const valueUpdates = await prisma.investmentValueUpdate.findMany({ where: { investmentId: id }, orderBy: { createdAt: "desc" } });
    return NextResponse.json({ investment: { ...investment, ...computeGain(investment.amountInvested, investment.currentValue) }, valueUpdates });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    await loadOwnedInvestment(session.user.id, id);

    const data = investmentUpdateSchema.parse(await req.json());
    const updateData: Prisma.InvestmentUncheckedUpdateInput = { ...data };
    const investment = await prisma.investment.update({ where: { id }, data: updateData });
    return NextResponse.json({ investment: { ...investment, ...computeGain(investment.amountInvested, investment.currentValue) } });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    await loadOwnedInvestment(session.user.id, id);
    await prisma.investment.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
