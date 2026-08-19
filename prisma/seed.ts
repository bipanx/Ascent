/**
 * Demo/seed data — clearly separated from application logic (spec §40).
 * Safe to re-run: it wipes and recreates everything under a fixed set of
 * demo accounts rather than accumulating duplicates.
 *
 * Run with: npm run db:seed
 */
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { generateLevelCurve, getLevelForXP } from "../src/lib/gamification";

const adapter = new PrismaBetterSqlite3({ url: process.env.DATABASE_URL ?? "file:./dev.db" });
const prisma = new PrismaClient({ adapter });

const DEMO_PASSWORD = "Password123";

const DEMO_USERS = [
  { email: "alex@demo.growth.app", username: "alex", displayName: "Alex Rivera", bio: "Building a morning routine, one day at a time.", xp: 640 },
  { email: "priya@demo.growth.app", username: "priya", displayName: "Priya Shah", bio: "Studying for the bar exam. Consistency > intensity.", xp: 1450 },
  { email: "marcus@demo.growth.app", username: "marcus", displayName: "Marcus Chen", bio: "Freelance designer. Trying to lift 3x/week without burning out.", xp: 320 },
  { email: "sofia@demo.growth.app", username: "sofia", displayName: "Sofia Novak", bio: "Learning Japanese. Restarted my streak twice this year — still here.", xp: 890 },
  { email: "james@demo.growth.app", username: "james", displayName: "James Okafor", bio: "Founder. Sleep is the habit I keep dropping.", xp: 210 },
  { email: "you@demo.growth.app", username: "you", displayName: "Demo User", bio: "This is the account to sign in with and explore the app.", xp: 480 },
];

const BADGES = [
  { key: "first-streak", name: "First Streak", description: "Complete a 3-day streak.", icon: "Flame", category: "STREAK", criteria: { type: "STREAK", threshold: 3 }, xpReward: 20, coinReward: 10 },
  { key: "week-warrior", name: "Week Warrior", description: "Complete habits for 7 consecutive days.", icon: "Flame", category: "STREAK", criteria: { type: "STREAK", threshold: 7 }, xpReward: 40, coinReward: 15 },
  { key: "consistency-master", name: "Consistency Master", description: "Reach a 30-day streak.", icon: "Trophy", category: "CONSISTENCY", criteria: { type: "STREAK", threshold: 30 }, xpReward: 150, coinReward: 50 },
  { key: "goal-crusher", name: "Goal Crusher", description: "Complete a major goal.", icon: "Target", category: "GOAL", criteria: { type: "GOALS_COMPLETED", threshold: 1 }, xpReward: 100, coinReward: 30 },
  { key: "knowledge-seeker", name: "Knowledge Seeker", description: "Complete a course.", icon: "BookOpen", category: "LEARNING", criteria: { type: "COURSES_COMPLETED", threshold: 1 }, xpReward: 80, coinReward: 25 },
  { key: "community-supporter", name: "Community Supporter", description: "Support 10 community members.", icon: "HeartHandshake", category: "COMMUNITY", criteria: { type: "COMMUNITY_SUPPORT_GIVEN", threshold: 10 }, xpReward: 40, coinReward: 15 },
  { key: "challenge-champion", name: "Challenge Champion", description: "Complete a community challenge.", icon: "Award", category: "CHALLENGE", criteria: { type: "CHALLENGES_COMPLETED", threshold: 1 }, xpReward: 100, coinReward: 30 },
  { key: "century-club", name: "Century Club", description: "Complete 100 total habit check-ins.", icon: "Medal", category: "CONSISTENCY", criteria: { type: "TOTAL_COMPLETIONS", threshold: 100 }, xpReward: 120, coinReward: 40 },
];

const CHALLENGES = [
  { title: "30-Day Morning Routine", description: "Build a calm, consistent start to your day for 30 days straight.", category: "Productivity", durationDays: 30, xpReward: 150, coinReward: 30, isFeatured: true },
  { title: "21-Day Reading Challenge", description: "Read for at least 15 minutes a day for 21 days.", category: "Learning", durationDays: 21, xpReward: 120, coinReward: 25, isFeatured: true },
  { title: "30-Day Fitness Challenge", description: "Move your body every day for 30 days — any movement counts.", category: "Fitness", durationDays: 30, xpReward: 150, coinReward: 30, isFeatured: false },
  { title: "7-Day Digital Detox", description: "Cut recreational screen time for one focused week.", category: "Mindfulness", durationDays: 7, xpReward: 60, coinReward: 15, isFeatured: false },
  { title: "100-Day Learning Challenge", description: "Learn something new — a language, a skill, a subject — every day for 100 days.", category: "Learning", durationDays: 100, xpReward: 300, coinReward: 80, isFeatured: false },
];

async function main() {
  console.log("Seeding demo data...");

  // --- Wipe existing demo state (idempotent re-runs) ------------------------
  const existingUsers = await prisma.user.findMany({ where: { email: { in: DEMO_USERS.map((u) => u.email) } } });
  if (existingUsers.length) {
    await prisma.user.deleteMany({ where: { id: { in: existingUsers.map((u) => u.id) } } });
  }
  await prisma.badge.deleteMany({ where: { key: { in: BADGES.map((b) => b.key) } } });
  await prisma.challenge.deleteMany({ where: { title: { in: CHALLENGES.map((c) => c.title) } } });
  await prisma.course.deleteMany({ where: { title: "30 Days of Discipline" } });
  await prisma.level.deleteMany();

  // --- Level curve reference table ------------------------------------------
  await prisma.level.createMany({
    data: generateLevelCurve().map((l) => ({ level: l.level, xpRequired: l.xpRequired, title: l.title })),
  });

  // --- Badges -----------------------------------------------------------------
  const badges = await Promise.all(BADGES.map((b) => prisma.badge.create({ data: b })));
  const badgeByKey = new Map(badges.map((b) => [b.key, b]));

  // --- Challenges ---------------------------------------------------------------
  const challenges = await Promise.all(
    CHALLENGES.map((c) =>
      prisma.challenge.create({ data: { ...c, badgeId: c.title === "30-Day Fitness Challenge" ? badgeByKey.get("challenge-champion")?.id : undefined } })
    )
  );

  // --- Course: "30 Days of Discipline" -----------------------------------------
  const course = await prisma.course.create({
    data: {
      title: "30 Days of Discipline",
      description: "Build the daily systems that make consistency automatic instead of effortful.",
      category: "Discipline",
      level: "BEGINNER",
      coverColor: "#6366F1",
      xpReward: 100,
      modules: {
        create: [
          {
            title: "Understanding Discipline",
            order: 1,
            lessons: {
              create: [
                {
                  order: 1,
                  title: "What discipline actually is",
                  type: "TEXT",
                  xpReward: 15,
                  content: { body: "Discipline isn't about willpower — it's about designing your environment and routines so the right action requires less decision-making. This course builds that system with you, one small piece at a time." },
                },
                {
                  order: 2,
                  title: "Quiz: Discipline vs. motivation",
                  type: "QUIZ",
                  xpReward: 15,
                  content: {
                    question: "Which is a more reliable driver of long-term consistency?",
                    options: ["Motivation", "Systems and environment design", "Willpower alone", "Deadlines"],
                    correctIndex: 1,
                  },
                },
              ],
            },
          },
          {
            title: "Building a Morning Routine",
            order: 2,
            lessons: {
              create: [
                {
                  order: 1,
                  title: "Design a routine you'll actually keep",
                  type: "EXERCISE",
                  xpReward: 15,
                  content: { body: "Pick 2-3 anchors for your morning — not ten. Write down the smallest version of each one that still counts as done." },
                },
                {
                  order: 2,
                  title: "Habit assignment: Build your morning habit",
                  type: "HABIT_ASSIGNMENT",
                  xpReward: 20,
                  content: { body: "Create your first morning habit in the Habits tab now. Keep it small enough that skipping it feels harder than doing it.", suggestedCategory: "Productivity" },
                },
              ],
            },
          },
          {
            title: "Eliminating Distractions",
            order: 3,
            lessons: {
              create: [
                { order: 1, title: "Audit your environment", type: "TEXT", xpReward: 15, content: { body: "List every recurring distraction in your daily environment, then remove or block the three biggest ones this week." } },
              ],
            },
          },
          {
            title: "Creating Systems",
            order: 4,
            lessons: {
              create: [
                { order: 1, title: "Systems beat goals", type: "TEXT", xpReward: 15, content: { body: "A goal is a direction. A system is what you repeat regardless of motivation. This app's habit tracker is built to be your system." } },
              ],
            },
          },
          {
            title: "Handling Failure",
            order: 5,
            lessons: {
              create: [
                { order: 1, title: "Recovery Mode, explained", type: "TEXT", xpReward: 15, content: { body: "Missing a day is data, not failure. The only rule: never miss twice in a row. Restart small, restart fast." } },
              ],
            },
          },
          {
            title: "Maintaining Consistency",
            order: 6,
            lessons: {
              create: [
                { order: 1, title: "Your 30-day plan", type: "EXERCISE", xpReward: 20, content: { body: "Write down the one habit you'll protect above all others for the next 30 days." } },
              ],
            },
          },
        ],
      },
    },
    include: { modules: { include: { lessons: true } } },
  });

  // --- Users --------------------------------------------------------------------
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const now = new Date();
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const today = startOfDay(now);
  const daysAgo = (n: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() - n);
    return d;
  };

  const HABIT_TEMPLATES = [
    { name: "Morning Run", category: "Fitness", icon: "Footprints", frequencyType: "DAILY", difficulty: "MEDIUM", xpReward: 15, coinReward: 3 },
    { name: "Read 20 Pages", category: "Learning", icon: "BookOpen", frequencyType: "DAILY", difficulty: "EASY", xpReward: 10, coinReward: 2 },
    { name: "Drink 2L Water", category: "Health", icon: "GlassWater", frequencyType: "DAILY", difficulty: "EASY", xpReward: 5, coinReward: 1 },
    { name: "Meditate 10 Minutes", category: "Mindfulness", icon: "Sparkles", frequencyType: "DAILY", difficulty: "EASY", xpReward: 10, coinReward: 2 },
    { name: "Deep Work Block", category: "Productivity", icon: "Timer", frequencyType: "WEEKDAYS", difficulty: "HARD", xpReward: 18, coinReward: 4 },
  ];

  for (const demoUser of DEMO_USERS) {
    const user = await prisma.user.create({
      data: { email: demoUser.email, passwordHash, emailVerified: now, role: demoUser.email === "you@demo.growth.app" ? "ADMIN" : "USER" },
    });

    const level = getLevelForXP(demoUser.xp).level;
    await prisma.profile.create({
      data: {
        userId: user.id,
        username: demoUser.username,
        displayName: demoUser.displayName,
        bio: demoUser.bio,
        level,
        xp: demoUser.xp,
        coins: Math.round(demoUser.xp / 4),
      },
    });
    await prisma.userSettings.create({ data: { userId: user.id, onboardingCompletedAt: now } });
    await prisma.notificationPreference.create({ data: { userId: user.id } });

    const goal = await prisma.goal.create({
      data: { userId: user.id, title: "Build a consistent daily routine", category: "Personal Growth", status: "ACTIVE" },
    });

    // Give each demo user 2-4 habits from the template pool.
    const habitCount = 2 + (demoUser.username.length % 3);
    const habits = [];
    for (let i = 0; i < habitCount; i++) {
      const tpl = HABIT_TEMPLATES[i % HABIT_TEMPLATES.length];
      const habit = await prisma.habit.create({
        data: {
          userId: user.id,
          goalId: goal.id,
          name: tpl.name,
          category: tpl.category,
          icon: tpl.icon,
          frequencyType: tpl.frequencyType,
          difficulty: tpl.difficulty,
          xpReward: tpl.xpReward,
          coinReward: tpl.coinReward,
          startDate: daysAgo(20),
        },
      });
      habits.push(habit);
    }

    // Backfill ~20 days of completions per habit with realistic gaps
    // (including a short recent gap on one habit so Recovery Mode has
    // something real to react to).
    let overallCurrentStreak = 0;
    let overallBestStreak = 0;
    let runningStreak = 0;
    for (let dayOffset = 19; dayOffset >= 0; dayOffset--) {
      const date = daysAgo(dayOffset);
      let anyCompletedThisDay = false;

      for (const [habitIndex, habit] of habits.entries()) {
        const isRecoveryHabit = habitIndex === 0 && demoUser.username !== "you";
        const skipRecent = isRecoveryHabit && dayOffset <= 2; // recent 3-day gap
        const randomSkip = Math.random() < 0.12; // occasional realistic miss
        if (skipRecent || randomSkip) continue;

        await prisma.habitCompletion.create({
          data: { habitId: habit.id, userId: user.id, date, xpEarned: habit.xpReward, coinsEarned: habit.coinReward },
        });
        anyCompletedThisDay = true;
      }

      if (anyCompletedThisDay) {
        runningStreak += 1;
        overallBestStreak = Math.max(overallBestStreak, runningStreak);
      } else {
        runningStreak = 0;
      }
    }
    overallCurrentStreak = runningStreak;

    // Sync each habit's cached streak fields + lastCompletedAt from its completions.
    for (const habit of habits) {
      const completions = await prisma.habitCompletion.findMany({
        where: { habitId: habit.id },
        orderBy: { date: "desc" },
      });
      let current = 0;
      let best = 0;
      let running = 0;
      let prevDate: Date | null = null;
      const sortedAsc = [...completions].sort((a, b) => a.date.getTime() - b.date.getTime());
      for (const c of sortedAsc) {
        if (prevDate && Math.round((c.date.getTime() - prevDate.getTime()) / 86_400_000) === 1) {
          running += 1;
        } else {
          running = 1;
        }
        best = Math.max(best, running);
        prevDate = c.date;
      }
      // Current streak = trailing run ending today (0 if last completion isn't today/yesterday).
      if (completions.length > 0) {
        const lastDate = completions[0].date;
        const gap = Math.round((today.getTime() - lastDate.getTime()) / 86_400_000);
        current = gap <= 1 ? running : 0;
      }
      await prisma.habit.update({
        where: { id: habit.id },
        data: { currentStreak: current, bestStreak: best, lastCompletedAt: completions[0]?.date ?? null },
      });
    }

    await prisma.userStreak.create({
      data: { userId: user.id, currentStreak: overallCurrentStreak, bestStreak: overallBestStreak, lastActiveDate: overallCurrentStreak > 0 ? today : daysAgo(3) },
    });

    // A couple of unlocked badges for users with enough history.
    if (overallBestStreak >= 3) {
      await prisma.userBadge.create({ data: { userId: user.id, badgeId: badgeByKey.get("first-streak")!.id } });
    }
    if (overallBestStreak >= 7) {
      await prisma.userBadge.create({ data: { userId: user.id, badgeId: badgeByKey.get("week-warrior")!.id } });
    }

    // XP/coin transaction history (rough log matching the profile's starting XP).
    await prisma.xPTransaction.create({ data: { userId: user.id, amount: demoUser.xp, reason: "Historical activity", sourceType: "HABIT" } });
    await prisma.coinTransaction.create({ data: { userId: user.id, amount: Math.round(demoUser.xp / 4), reason: "Historical activity", sourceType: "HABIT" } });
  }

  // --- Challenge participation ---------------------------------------------------
  const allUsers = await prisma.user.findMany({ where: { email: { in: DEMO_USERS.map((u) => u.email) } }, include: { profile: true } });
  for (const [index, user] of allUsers.entries()) {
    const challenge = challenges[index % challenges.length];
    await prisma.challengeParticipant.create({
      data: {
        challengeId: challenge.id,
        userId: user.id,
        progress: 20 + index * 10,
        daysCompleted: Math.round((challenge.durationDays * (20 + index * 10)) / 100),
      },
    });
  }

  // --- Course progress for one demo user ------------------------------------------
  const you = allUsers.find((u) => u.email === "you@demo.growth.app")!;
  const firstTwoLessons = course.modules.flatMap((m) => m.lessons).slice(0, 2);
  for (const lesson of firstTwoLessons) {
    await prisma.lessonCompletion.create({ data: { userId: you.id, lessonId: lesson.id, xpEarned: lesson.xpReward } });
  }
  await prisma.courseProgress.create({
    data: {
      userId: you.id,
      courseId: course.id,
      status: "IN_PROGRESS",
      progressPercent: Math.round((2 / course.modules.flatMap((m) => m.lessons).length) * 100),
    },
  });

  // --- Community posts + comments + support --------------------------------------
  const [alex, priya, marcus, sofia, james] = allUsers.filter((u) => u.email !== "you@demo.growth.app");

  const posts = await Promise.all([
    prisma.communityPost.create({ data: { userId: priya.id, type: "ACHIEVEMENT", content: "Just hit a 21-day study streak for the bar exam. Never thought I'd get this far without burning out." } }),
    prisma.communityPost.create({ data: { userId: alex.id, type: "PROGRESS", content: "Improved my morning routine consistency from 40% to 78% this month. Small anchors > big overhauls." } }),
    prisma.communityPost.create({ data: { userId: james.id, type: "STRUGGLE", content: "I've missed my sleep habit for 4 days straight. Founder life is rough right now. Any tips for protecting a bedtime when work never really stops?" } }),
    prisma.communityPost.create({ data: { userId: sofia.id, type: "QUESTION", content: "How do you all stay consistent with language learning when life gets busy? I keep restarting my streak." } }),
    prisma.communityPost.create({ data: { userId: marcus.id, type: "PROGRESS", content: "3 gym sessions this week without skipping once. Small win, but it's the first time in months." } }),
  ]);

  await prisma.comment.create({ data: { postId: posts[2].id, userId: alex.id, content: "Setting a hard stop alarm helped me more than any bedtime routine. Good luck, you've got this." } });
  await prisma.comment.create({ data: { postId: posts[2].id, userId: you.id, content: "Missing 4 days doesn't erase the progress you've already made. Restart small tonight." } });
  await prisma.comment.create({ data: { postId: posts[3].id, userId: priya.id, content: "I anchor it to my commute — even 5 minutes of Duolingo on the train keeps the streak alive." } });

  await prisma.support.createMany({
    data: [
      { postId: posts[0].id, userId: alex.id },
      { postId: posts[0].id, userId: you.id },
      { postId: posts[0].id, userId: sofia.id },
      { postId: posts[1].id, userId: priya.id },
      { postId: posts[2].id, userId: alex.id },
      { postId: posts[2].id, userId: you.id },
      { postId: posts[2].id, userId: sofia.id },
      { postId: posts[4].id, userId: priya.id },
    ],
  });

  await prisma.followEdge.createMany({
    data: [
      { followerId: you.id, followingId: alex.id },
      { followerId: you.id, followingId: priya.id },
      { followerId: alex.id, followingId: you.id },
      { followerId: sofia.id, followingId: priya.id },
    ],
  });

  // --- A few notifications for the demo account -----------------------------------
  await prisma.notification.createMany({
    data: [
      { userId: you.id, type: "ACHIEVEMENT", title: "Badge unlocked: First Streak", body: "You've unlocked the \"First Streak\" badge.", link: "/rewards" },
      { userId: you.id, type: "COMMUNITY_INTERACTION", title: "New comment on your post", body: "Someone replied to your progress update.", link: "/community" },
      { userId: you.id, type: "AI_MOTIVATION", title: "Your coach has a note for you", body: "You normally complete your reading habit around 8 PM. You haven't completed it yet today.", link: "/coach", isRead: true },
    ],
  });

  console.log("Seed complete.");
  console.log(`Demo accounts (password: ${DEMO_PASSWORD}):`);
  for (const u of DEMO_USERS) console.log(`  ${u.email}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
