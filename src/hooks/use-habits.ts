import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { HabitInput } from "@/lib/validations/habits";

export interface Habit {
  id: string;
  name: string;
  description: string | null;
  icon: string;
  category: string;
  color: string;
  frequencyType: string;
  frequencyConfig: unknown;
  targetPerPeriod: number;
  reminderTime: string | null;
  difficulty: string;
  xpReward: number;
  coinReward: number;
  status: string;
  currentStreak: number;
  bestStreak: number;
  lastCompletedAt: string | null;
  notes: string | null;
  goalId: string | null;
}

export function useHabits(status?: string) {
  return useQuery({
    queryKey: ["habits", status ?? "all"],
    queryFn: () => api.get<{ habits: Habit[] }>(`/api/habits${status ? `?status=${status}` : ""}`),
  });
}

function invalidateAll(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: ["habits"] });
  queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  queryClient.invalidateQueries({ queryKey: ["progress"] });
}

export function useCreateHabit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<HabitInput>) => api.post<{ habit: Habit }>("/api/habits", data),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useUpdateHabit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<HabitInput> & { status?: string } }) =>
      api.patch<{ habit: Habit }>(`/api/habits/${id}`, data),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useDeleteHabit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/habits/${id}`),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useDuplicateHabit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post<{ habit: Habit }>(`/api/habits/${id}/duplicate`),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useCompleteHabitMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post(`/api/habits/${id}/complete`),
    onSuccess: () => invalidateAll(queryClient),
  });
}
