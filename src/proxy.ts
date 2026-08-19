import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/lib/auth.config";

// Edge-safe auth instance (no Prisma adapter / bcrypt) — see auth.config.ts.
const { auth } = NextAuth(authConfig);

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/habits",
  "/challenges",
  "/community",
  "/courses",
  "/coach",
  "/progress",
  "/rewards",
  "/notifications",
  "/profile",
  "/settings",
  "/admin",
  "/onboarding",
];

const AUTH_PAGES = ["/login", "/register"];

// Next.js 16 renamed the "middleware" file convention to "proxy" — same
// runtime contract, this file just has the new name (src/proxy.ts).
export default auth((req) => {
  const { nextUrl } = req;
  const path = nextUrl.pathname;
  const isLoggedIn = !!req.auth;

  const isProtected = PROTECTED_PREFIXES.some((p) => path === p || path.startsWith(p + "/"));
  const isAuthPage = AUTH_PAGES.some((p) => path === p || path.startsWith(p + "/"));
  const isAdminRoute = path === "/admin" || path.startsWith("/admin/");

  if (isProtected && !isLoggedIn) {
    const loginUrl = new URL("/login", nextUrl);
    loginUrl.searchParams.set("callbackUrl", path);
    return NextResponse.redirect(loginUrl);
  }

  if (isAdminRoute && isLoggedIn && req.auth?.user.role !== "ADMIN") {
    return NextResponse.redirect(new URL("/dashboard", nextUrl));
  }

  if (isAuthPage && isLoggedIn) {
    return NextResponse.redirect(new URL("/dashboard", nextUrl));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.[\\w]+$).*)"],
};
