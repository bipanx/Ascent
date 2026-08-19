import { prisma } from "@/lib/prisma";

/** Turns "Alex Rivera" into "alex-rivera", stripping anything URL-unsafe. */
export function slugifyUsername(seed: string): string {
  const base = seed
    .toLowerCase()
    .replace(/@.*/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
  return base || "member";
}

export async function generateUniqueUsername(seed: string): Promise<string> {
  const base = slugifyUsername(seed);
  let candidate = base;
  let suffix = 0;
  // Small collision space in a demo app — a bounded loop is plenty.
  while (await prisma.profile.findUnique({ where: { username: candidate } })) {
    suffix += 1;
    candidate = `${base}-${suffix}`;
  }
  return candidate;
}

/**
 * Creates every row a fully-usable account needs beyond the bare `User`:
 * Profile, UserSettings, NotificationPreference, and UserStreak. Called
 * from credentials registration and from the Auth.js `createUser` event
 * for OAuth sign-ups, so both paths end up in the same state.
 */
export async function provisionNewUser(userId: string, displayNameSeed: string) {
  const username = await generateUniqueUsername(displayNameSeed);

  await prisma.$transaction([
    prisma.profile.create({
      data: {
        userId,
        username,
        displayName: displayNameSeed.split("@")[0] || "New Member",
      },
    }),
    prisma.userSettings.create({ data: { userId } }),
    prisma.notificationPreference.create({ data: { userId } }),
    prisma.userStreak.create({ data: { userId } }),
  ]);
}
