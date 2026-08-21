import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api";
import { isHabitDueToday } from "@/lib/habits/due-today";
import { isWithinQuietHours } from "@/lib/notifications/service";
import { getRecoveryStatus, missedDaysSince } from "@/lib/recovery";
import { completeHabit, type CompleteHabitResult } from "@/lib/habits/complete-habit";
import { completeTask, markTaskNotDone, type CompleteTaskResult } from "@/lib/tasks/complete-task";

/** After this hour, an open task due today is eligible for a check-in. */
const TASK_CHECKIN_HOUR = 14;

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function nowHHMM(d: Date) {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export interface PendingCheckIn {
  id: string;
  kind: string;
  question: string;
  habitId: string | null;
  taskId: string | null;
}

function toPending(row: { id: string; kind: string; question: string; habitId: string | null; taskId: string | null }): PendingCheckIn {
  return { id: row.id, kind: row.kind, question: row.question, habitId: row.habitId, taskId: row.taskId };
}

/**
 * Returns the one check-in the floating AI bubble should currently show, if
 * any (spec §8/§17). Deliberately returns at most one at a time — the
 * anti-spam mechanism isn't a rate limiter, it's "never more than one open
 * question, and never the same habit/task twice in a day" (enforced by the
 * DailyCheckIn unique constraint).
 */
export async function getNextCheckIn(userId: string): Promise<PendingCheckIn | null> {
  const now = new Date();
  const today = startOfDay(now);

  const prefs = await prisma.notificationPreference.findUnique({ where: { userId } });
  if (prefs && isWithinQuietHours(prefs.quietHoursStart, prefs.quietHoursEnd, now)) return null;

  const todaysCheckIns = await prisma.dailyCheckIn.findMany({ where: { userId, date: today } });
  const stillPending = todaysCheckIns.find((c) => c.response === null);
  if (stillPending) return toPending(stillPending);

  const askedHabitIds = new Set(todaysCheckIns.filter((c) => c.habitId).map((c) => c.habitId));
  const askedTaskIds = new Set(todaysCheckIns.filter((c) => c.taskId).map((c) => c.taskId));

  if (prefs?.habitReminders !== false) {
    const habits = await prisma.habit.findMany({
      where: { userId, status: "ACTIVE", reminderTime: { not: null } },
      include: { completions: { where: { date: today } } },
    });
    const nowTime = nowHHMM(now);
    const candidate = habits
      .filter(
        (h) =>
          isHabitDueToday(h, today) &&
          h.completions.length === 0 &&
          !askedHabitIds.has(h.id) &&
          h.reminderTime !== null &&
          h.reminderTime <= nowTime
      )
      .sort((a, b) => (a.reminderTime ?? "").localeCompare(b.reminderTime ?? ""))[0];

    if (candidate) {
      const created = await prisma.dailyCheckIn.create({
        data: {
          userId,
          date: today,
          kind: "HABIT",
          habitId: candidate.id,
          question: `Did you finish your ${candidate.name} today?`,
        },
      });
      return toPending(created);
    }
  }

  if (prefs?.taskReminders !== false && now.getHours() >= TASK_CHECKIN_HOUR) {
    // Exact-equality on dueDate isn't safe here — a date-only input parses
    // as UTC midnight, which won't always equal `today`'s local midnight.
    // Compare y/m/d components instead (same approach as the dashboard's
    // "due today" filter — src/lib/dashboard.ts).
    const tasks = await prisma.task.findMany({
      where: { userId, status: { in: ["TODO", "IN_PROGRESS"] }, dueDate: { not: null } },
    });
    const candidate = tasks.find((t) => t.dueDate && isSameDay(t.dueDate, today) && !askedTaskIds.has(t.id));

    if (candidate) {
      const created = await prisma.dailyCheckIn.create({
        data: {
          userId,
          date: today,
          kind: "TASK",
          taskId: candidate.id,
          question: `Have you finished "${candidate.title}" yet? It's due today.`,
        },
      });
      return toPending(created);
    }
  }

  return null;
}

/**
 * Cheap signal for the floating bubble's "important task" state (spec §7)
 * — an overdue or due-today MUST_DO task exists. Deliberately not the full
 * dashboard aggregation (src/lib/dashboard.ts): the bubble polls this
 * endpoint from every authenticated page, so it only asks for a count.
 */
export async function hasImportantTask(userId: string): Promise<boolean> {
  const today = startOfDay(new Date());
  const count = await prisma.task.count({
    where: {
      userId,
      status: { in: ["TODO", "IN_PROGRESS"] },
      priority: "MUST_DO",
      OR: [{ dueDate: { lte: today } }, { dueDate: null }],
    },
  });
  return count > 0;
}

export interface CheckInDetail extends PendingCheckIn {
  response: string | null;
}

export async function getCheckIn(userId: string, checkInId: string): Promise<CheckInDetail> {
  const row = await prisma.dailyCheckIn.findFirst({ where: { id: checkInId, userId } });
  if (!row) throw new ApiError(404, "Check-in not found.");
  return { ...toPending(row), response: row.response };
}

export interface CheckInResponseResult {
  response: "DONE" | "NOT_DONE" | "REPLIED";
  completion: CompleteHabitResult | CompleteTaskResult | null;
  message: string | null;
}

/**
 * DONE / NOT DONE / REPLY (spec §9-11). Reuses completeHabit()/
 * completeTask()/markTaskNotDone() — the check-in popup is just another
 * entry point into the same transactional completion logic every other
 * surface uses, never a parallel implementation.
 */
export async function respondToCheckIn(
  userId: string,
  checkInId: string,
  response: "DONE" | "NOT_DONE" | "REPLIED"
): Promise<CheckInResponseResult> {
  const checkIn = await prisma.dailyCheckIn.findFirst({ where: { id: checkInId, userId } });
  if (!checkIn) throw new ApiError(404, "Check-in not found.");
  if (checkIn.response) throw new ApiError(409, "This check-in was already answered.");

  let completion: CompleteHabitResult | CompleteTaskResult | null = null;
  let message: string | null = null;

  if (response === "DONE") {
    if (checkIn.kind === "HABIT" && checkIn.habitId) {
      completion = await completeHabit(userId, checkIn.habitId);
    } else if (checkIn.kind === "TASK" && checkIn.taskId) {
      completion = await completeTask(userId, checkIn.taskId);
    }
  } else if (response === "NOT_DONE") {
    if (checkIn.kind === "HABIT" && checkIn.habitId) {
      // No DB write for the habit itself — a miss is just the absence of a
      // completion (spec §10: "do not unnecessarily punish the user").
      const habit = await prisma.habit.findFirst({ where: { id: checkIn.habitId, userId } });
      const missed = habit ? missedDaysSince(habit.lastCompletedAt, new Date()) + 1 : 1;
      message = getRecoveryStatus(missed, habit?.name).message;
    } else if (checkIn.kind === "TASK" && checkIn.taskId) {
      await markTaskNotDone(userId, checkIn.taskId);
      message = "No problem — you can pick this back up anytime.";
    }
  }

  await prisma.dailyCheckIn.update({ where: { id: checkInId }, data: { response, respondedAt: new Date() } });

  return { response, completion, message };
}
