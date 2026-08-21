# Ascent — Social Habit & Personal Growth Platform

An AI-powered personal growth platform: habit tracking, gamification (XP/levels/coins/badges), a social community, challenges, courses, and an AI growth coach — built around one principle:

> You don't need to be perfect. You need to keep progressing.

This is **Phase 1 (MVP+)** of the product spec — see [Scope](#scope--what-phase-2-adds) for what's deliberately deferred.

## Tech stack

- **Framework**: Next.js 16 (App Router) + React 19 + TypeScript
- **Styling / UI**: Tailwind CSS v4 + shadcn/ui (base-ui primitives)
- **Database**: PostgreSQL-portable schema, running on **SQLite** locally via Prisma (see [Switching to Postgres](#switching-to-postgres))
- **Auth**: Auth.js (NextAuth v5) — email/password (bcrypt) + optional Google OAuth
- **Validation**: Zod on every API route
- **Data fetching**: TanStack Query
- **Charts**: Recharts
- **AI**: A provider-agnostic `AIService` abstraction with a fully-functional mock provider by default, and a real Anthropic adapter that's one env var away — see [`src/lib/ai/README.md`](src/lib/ai/README.md)
- **State**: Zustand (only for the tiny cross-page celebration overlay state; everything else is server state via React Query)

## Getting started

Prerequisites: Node.js 20+, npm.

```bash
npm install
cp .env.example .env        # then set AUTH_SECRET (see below)
npm run db:migrate           # creates prisma/dev.db and applies migrations
npm run db:seed              # demo users, habits, posts, a course, badges, challenges
npm run dev
```

Generate an `AUTH_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Open http://localhost:3000. Sign in with any seeded demo account (password `Password123`):

| Email | Notes |
|---|---|
| `you@demo.growth.app` | Admin role — can access `/admin` |
| `alex@demo.growth.app`, `priya@demo.growth.app`, `marcus@demo.growth.app`, `sofia@demo.growth.app`, `james@demo.growth.app` | Regular members with habit history, one currently mid-Recovery-Mode |

Demo data lives entirely in [`prisma/seed.ts`](prisma/seed.ts), clearly separated from application logic — re-run `npm run db:seed` any time to reset it.

## Environment variables

See [`.env.example`](.env.example) for the full list. Only `DATABASE_URL` and `AUTH_SECRET` are required to run locally; everything else (Google OAuth, the real AI provider) is optional and stays inactive — no broken buttons — until configured.

## Architecture notes

- **Gamification engine** — [`src/lib/gamification.ts`](src/lib/gamification.ts): the XP curve, coin rules, streak-milestone bonuses, and badge-criteria evaluation are pure functions, used identically by the seed script and every completion route so they can never drift apart.
- **Recovery Mode** — [`src/lib/recovery.ts`](src/lib/recovery.ts): the "don't punish a missed day" product principle, implemented once and reused by the dashboard banner, the AI coach's mock responses, and the `/api/dashboard` recovery signal.
- **Habit completion** — [`src/lib/habits/complete-habit.ts`](src/lib/habits/complete-habit.ts): the single transactional entry point for XP, coins, streaks, and badge unlocks. Every completion surface (dashboard, habits page, course "habit assignment" lessons) calls this.
- **AI abstraction** — [`src/lib/ai/`](src/lib/ai): `AIService` → `AIProvider` interface → `MockAIProvider` (default) or `AnthropicProvider`. The frontend never talks to an AI SDK directly, only `/api/ai/*`.
- **Notifications** — [`src/lib/notifications/service.ts`](src/lib/notifications/service.ts): a `NotificationService.notify()` abstraction that already respects per-category preferences and quiet-hours; only the transport (email/push) is a Phase 2 addition.
- **Security** — every API route calls `requireSession()`/`requireAdmin()` ([`src/lib/api.ts`](src/lib/api.ts)) and scopes all Prisma queries by the authenticated `userId`; Zod validates every input; a simple in-memory rate limiter ([`src/lib/rate-limit.ts`](src/lib/rate-limit.ts)) covers auth, AI, and post-creation routes — swap it for a Redis-backed limiter for a multi-instance production deployment.

## Switching to Postgres

The schema ([`prisma/schema.prisma`](prisma/schema.prisma)) is written to avoid SQLite-specific quirks (no native `enum` blocks — allowed values are plain strings validated by Zod at the boundary) so the move is mechanical:

1. `datasource db { provider = "postgresql" }` in `prisma/schema.prisma`.
2. Set `DATABASE_URL` to a Postgres connection string.
3. In [`src/lib/prisma.ts`](src/lib/prisma.ts), replace `PrismaBetterSqlite3` with `PrismaPg` from `@prisma/adapter-pg` (`npm install @prisma/adapter-pg pg`), passing `{ connectionString: process.env.DATABASE_URL }`.
4. Do the same swap in [`prisma/seed.ts`](prisma/seed.ts).
5. `npx prisma migrate dev` to (re)create migrations against Postgres.

## AI Coach: mock vs. real provider

Ships on the mock provider — fully functional, contextual, zero API key required. To turn on a real model:

```env
AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=sk-ant-...
```

Full details: [`src/lib/ai/README.md`](src/lib/ai/README.md).

## Known, low-risk dev-tooling advisory

`npm audit` reports a high-severity advisory in `deepmerge-ts` (a transitive dependency of the Prisma CLI's config loader). It's a stack-exhaustion issue triggered by merging deeply recursive *untrusted* objects; this project only ever merges its own static `prisma.config.ts`, so it isn't exploitable here. Fixing it requires downgrading Prisma to 6.x, which isn't worth the churn for a dev-only dependency — revisit when Prisma ships a patched `@prisma/config`.

## Scope — what Phase 2 adds

Deliberately out of scope for this pass (flagged in the code, not silently dropped):

- Full admin CRUD for courses/challenges/badges, and a broadcast notification tool (the admin dashboard currently ships real Users/Reports/Stats, with the rest shown as labeled "Phase 2" placeholders)
- Payments (a `UserSettings.tier` field and the pricing page exist; no Stripe integration)
- Real email/push notification delivery (the `NotificationService` abstraction is ready for it)
- A product-analytics event pipeline (signups/retention/funnels)
- Activating Google OAuth and the real AI provider — both work today, they just need credentials in `.env`

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` / `npm run start` | Production build / start |
| `npm run db:migrate` | Create & apply a Prisma migration |
| `npm run db:seed` | Reset demo data |
| `npm run db:studio` | Prisma Studio (browse the local database) |
| `npm run db:reset` | Drop and recreate the local database from migrations |
| `npm run lint` | ESLint |




hello i am personalized ai 

