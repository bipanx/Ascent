import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { XPProgress } from "@/lib/gamification";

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
}

export interface DashboardResponse {
  profile: { displayName: string; level: number; xp: number; coins: number; xpProgress: XPProgress };
  streak: { current: number; best: number };
  todayStats: { completed: number; total: number; percent: number; xpEarnedToday: number; coinsEarnedToday: number };
  todayHabits: DashboardHabit[];
  recovery: { tier: string; missedDays: number; headline: string; message: string; suggestion: string | null } | null;
  hasHabits: boolean;
}

export function useDashboard() {
  return useQuery({
    queryKey: ["dashboard"],
    queryFn: () => api.get<DashboardResponse>("/api/dashboard"),
  });
}

export interface CompleteHabitResult {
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
    mutationFn: (habitId: string) => api.post<CompleteHabitResult>(`/api/habits/${habitId}/complete`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["habits"] });
      queryClient.invalidateQueries({ queryKey: ["progress"] });
    },
  });
}
