# AI Coach provider architecture

The frontend never calls an AI provider directly. The path is always:

```
Frontend  →  /api/ai/*  →  AIService (service.ts)  →  AIProvider  →  response
```

- `types.ts` — the `AIProvider` interface every provider implements, plus
  the `UserAIContext` shape built from real Prisma data (habits, streaks,
  completion rates, active challenge/course, Recovery Mode tier).
- `context.ts` — builds `UserAIContext` for a given user.
- `service.ts` — `AIService`, the only thing the rest of the app imports.
  Picks a provider based on `AI_PROVIDER`.
- `providers/mock.ts` — the default. Fully functional, contextual,
  templated responses. No API key, no network calls, safe for local dev
  and demos.
- `providers/anthropic.ts` — a real provider using `@anthropic-ai/sdk`,
  wired but **inactive by default**.

## Switching on the real provider

1. Set `ANTHROPIC_API_KEY` in `.env` to a real key.
2. Set `AI_PROVIDER=anthropic` in `.env`.
3. (Optional) set `ANTHROPIC_MODEL` to override the default model.

That's it — no other code changes. `AIService`'s public surface
(`chat`, `analyzeProgress`, `generateHabitPlan`, `generateMotivation`,
`generateWeeklyReview`) is identical either way.

## Adding another provider (e.g. OpenAI)

Implement `AIProvider` in a new file under `providers/`, then add a branch
for it in `getProvider()` in `service.ts`. Nothing else in the app needs
to change.
