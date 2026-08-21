import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

export interface ProgressResponse {
  dailyCompletionRate: { date: string; completions: number; percent: number }[];
  xpHistory: { date: string; xp: number }[];
  habitTrends: { habitId: string; name: string; completionRate: number }[];
  bestHabit: { name: string; completionRate: number } | null;
  weakestHabit: { name: string; completionRate: number } | null;
  mostConsistentDay: string;
  mostCommonMissedHabit: string | null;
  streak: { current: number; best: number };
  consistencyScore: number;
}

export function useProgress() {
  return useQuery({ queryKey: ["progress"], queryFn: () => api.get<ProgressResponse>("/api/progress") });
}

export interface WeeklyReview {
  id: string;
  weekStart: string;
  weekEnd: string;
  overallCompletion: number;
  bestHabitRate: number | null;
  weakestHabitRate: number | null;
  bestStreak: number;
  xpEarned: number;
  aiRecommendation: string;
}

export function useWeeklyReview() {
  return useQuery({
    queryKey: ["ai", "weekly-review"],
    queryFn: () => api.get<{ review: WeeklyReview }>("/api/ai/weekly-review"),
  });
}
