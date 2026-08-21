import { prisma } from "@/lib/prisma";
import { TASK_PRIORITY_ORDER } from "@/lib/constants";
import type { Task } from "@/generated/prisma/client";

/**
 * "On the plate today" (spec §15/§16): overdue, due today, or undated but
 * flagged MUST_DO — sorted priority-first, then soonest due. Shared by the
 * Today dashboard (src/lib/dashboard.ts) and the AI Daily Planner
 * (src/lib/daily-plan.ts) so "what's urgent today" has exactly one
 * definition instead of drifting between the two surfaces.
 */
export async function getPriorityTasks(userId: string, today: Date): Promise<Task[]> {
  const openTasks = await prisma.task.findMany({
    where: { userId, status: { in: ["TODO", "IN_PROGRESS"] } },
    orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }],
  });

  return openTasks
    .filter((t) => (t.dueDate && t.dueDate <= today) || (!t.dueDate && t.priority === "MUST_DO"))
    .sort((a, b) => {
      const rank = TASK_PRIORITY_ORDER[a.priority] - TASK_PRIORITY_ORDER[b.priority];
      if (rank !== 0) return rank;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.getTime() - b.dueDate.getTime();
    });
}
