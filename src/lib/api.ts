import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { auth } from "@/lib/auth";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Every authenticated API route calls this first — throws a 401 ApiError if there's no session. */
export async function requireSession() {
  const session = await auth();
  if (!session?.user?.id) {
    throw new ApiError(401, "You must be signed in to do that.");
  }
  return session;
}

export async function requireAdmin() {
  const session = await requireSession();
  if (session.user.role !== "ADMIN") {
    throw new ApiError(403, "Admin access required.");
  }
  return session;
}

/** Wraps a route handler body so ApiError/ZodError produce consistent JSON responses. */
export function handleApiError(error: unknown) {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: "Invalid input", issues: error.flatten() },
      { status: 400 }
    );
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
}
