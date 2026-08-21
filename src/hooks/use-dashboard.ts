import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { XPProgress } from "@/lib/gamification";
import type { PendingAction } from "./use-ai";

export interface TimelineEntry {
  time: string | null;
  icon: string;
  title: string;
  type: string;
  detail?: string;
}

export interface DashboardHabit {
  id: string;
  name: string;
  icon: string;
  category: string;
  color: string;
  frequencyType: string;
  currentStreak: number;
  xpReward: number;
  coinReward: number;
  reminderTime: string | null;
  difficulty: string;
  completedToday: boolean;
  todayCompletionStatus: "DONE" | "PARTIAL" | null;
}

export interface DashboardPriorityTask {
  id: string;
  title: string;
  priority: string;
  category: string;
  dueDate: string | null;
  status: string;
}

export interface DashboardResponse {
  profile: { displayName: string; level: number; xp: number; coins: number; xpProgress: XPProgress };
  streak: { current: number; best: number };
  todayStats: { completed: number; total: number; percent: number; xpEarnedToday: number; coinsEarnedToday: number };
  todayHabits: DashboardHabit[];
  recovery: { tier: string; missedDays: number; headline: string; message: string; suggestion: string | null } | null;
  hasHabits: boolean;
  tasksStats: { completed: number; total: number };
  priorityTasks: DashboardPriorityTask[];
  moreTasksCount: number;
  activeChallenge: { id: string; title: string; progress: number; daysCompleted: number; durationDays: number } | null;
  activeCourse: { id: string; title: string; progressPercent: number } | null;
  manifestation: { id: string; content: string; category: string } | null;
  timeline: TimelineEntry[];
  /** A recurring-pattern nudge (spec: "turn this into a habit?") — reuses the existing AI action propose→confirm flow/UI as-is, never a new mechanism. */
  pendingHabitSuggestion: PendingAction | null;
}

export function useDashboard() {
  return useQuery({
    queryKey: ["dashboard"],
    queryFn: () => api.get<DashboardResponse>("/api/dashboard"),
  });
}

export interface CompleteHabitResult {
  status: "DONE" | "PARTIAL";
  xpEarned: number;
  coinsEarned: number;
  habitStreak: number;
  overallStreak: number;
  leveledUp: boolean;
  newLevel: number;
  newBadges: { key: string; name: string; icon: string }[];
}

export function useCompleteHabit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ habitId, status }: { habitId: string; status?: "DONE" | "PARTIAL" }) =>
      api.post<CompleteHabitResult>(`/api/habits/${habitId}/complete`, { status: status ?? "DONE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["habits"] });
      queryClient.invalidateQueries({ queryKey: ["progress"] });
    },
  });
}
