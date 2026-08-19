import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession, handleApiError } from "@/lib/api";
import { notificationPreferenceSchema } from "@/lib/validations/settings";

export async function GET() {
  try {
    const session = await requireSession();
    const prefs = await prisma.notificationPreference.upsert({
      where: { userId: session.user.id },
      create: { userId: session.user.id },
      update: {},
    });
    return NextResponse.json({ preferences: prefs });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireSession();
    const data = notificationPreferenceSchema.parse(await req.json());
    const prefs = await prisma.notificationPreference.upsert({
      where: { userId: session.user.id },
      create: { userId: session.user.id, ...data },
      update: data,
    });
    return NextResponse.json({ preferences: prefs });
  } catch (error) {
    return handleApiError(error);
  }
}
