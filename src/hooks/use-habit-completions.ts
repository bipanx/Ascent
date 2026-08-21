import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

export interface HabitCompletion {
  id: string;
  habitId: string;
  date: string;
  completedAt: string;
  status: "DONE" | "PARTIAL";
  note: string | null;
  durationMinutes: number | null;
  xpEarned: number;
  coinsEarned: number;
}

/** @param month "YYYY-MM" — powers the habit detail page's monthly calendar and its Notes panel. */
export function useHabitCompletions(habitId: string, month: string) {
  return useQuery({
    queryKey: ["habit-completions", habitId, month],
    queryFn: () => api.get<{ completions: HabitCompletion[] }>(`/api/habits/${habitId}/completions?month=${month}`),
    enabled: !!habitId,
  });
}

/** @param days 7 | 30 | 90 | 365 — powers the habit detail page's history range chart. */
export function useHabitCompletionsRange(habitId: string, days: number) {
  return useQuery({
    queryKey: ["habit-completions", habitId, "days", days],
    queryFn: () => api.get<{ completions: HabitCompletion[] }>(`/api/habits/${habitId}/completions?days=${days}`),
    enabled: !!habitId,
  });
}

export function useUpdateCompletionNote(habitId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ completionId, note }: { completionId: string; note: string | null }) =>
      api.patch<{ completion: HabitCompletion }>(`/api/habits/${habitId}/completions/${completionId}`, { note }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["habit-completions", habitId] }),
  });
}
