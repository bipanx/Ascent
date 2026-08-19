import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError } from "@/lib/api";
import { profileUpdateSchema } from "@/lib/validations/settings";

export async function GET() {
  try {
    const session = await requireSession();
    const profile = await prisma.profile.findUnique({ where: { userId: session.user.id } });
    return NextResponse.json({ profile });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireSession();
    const data = profileUpdateSchema.parse(await req.json());
    const profile = await prisma.profile.update({ where: { userId: session.user.id }, data });
    return NextResponse.json({ profile });
  } catch (error) {
    return handleApiError(error);
  }
}
