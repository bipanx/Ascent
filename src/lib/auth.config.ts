import type { NextAuthConfig } from "next-auth";

/**
 * The subset of the Auth.js config that is safe to run in Next.js
 * middleware (Edge-compatible — no Prisma adapter, no bcrypt). The full
 * config in `auth.ts` (Node runtime: route handlers, server components)
 * spreads this and adds the adapter/providers/DB-touching callbacks.
 */
export const authConfig = {
  pages: {
    signIn: "/login",
  },
  session: { strategy: "jwt" },
  providers: [],
  callbacks: {
    session({ session, token }) {
      if (session.user) {
        session.user.id = (token.id as string) ?? "";
        session.user.role = (token.role as string) ?? "USER";
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
