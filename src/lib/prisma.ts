import { PrismaClient, Prisma } from "@/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

/**
 * Prisma's `Json?` fields need the `Prisma.JsonNull` sentinel to represent
 * a real SQL NULL on write — passing plain `null` there is ambiguous
 * (Prisma can't tell "clear this JSON field" from "no value provided").
 * Route handlers that accept optional JSON from Zod funnel it through
 * this before handing it to `prisma.*.create/update`.
 */
export function jsonOrNull(value: unknown): Prisma.InputJsonValue | typeof Prisma.JsonNull | undefined {
  if (value === null) return Prisma.JsonNull;
  if (value === undefined) return undefined;
  return value as Prisma.InputJsonValue;
}

// Prisma 7 requires an explicit driver adapter for SQL providers — see
// prisma/schema.prisma for the note on swapping this for `PrismaPg` when
// moving to Postgres in production.
function createPrismaClient() {
  const adapter = new PrismaBetterSqlite3({
    url: process.env.DATABASE_URL ?? "file:./dev.db",
  });
  return new PrismaClient({ adapter });
}

const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof createPrismaClient> | undefined;
};

// Reuse a single instance across hot-reloads in dev so we don't exhaust
// the SQLite connection pool.
export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
