import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { TaskInput } from "@/lib/validations/tasks";

export interface Task {
  id: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  dueTime: string | null;
  reminderAt: string | null;
  priority: string;
  category: string;
  status: string;
  notes: string | null;
  goalId: string | null;
  habitId: string | null;
  courseId: string | null;
  challengeId: string | null;
  completedAt: string | null;
  xpEarned: number;
  coinsEarned: number;
}

export function useTasks(status?: string) {
  return useQuery({
    queryKey: ["tasks", status ?? "all"],
    queryFn: () => api.get<{ tasks: Task[] }>(`/api/tasks${status ? `?status=${status}` : ""}`),
  });
}

function invalidateAll(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: ["tasks"] });
  queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  queryClient.invalidateQueries({ queryKey: ["progress"] });
}

export function useCreateTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<TaskInput>) => api.post<{ task: Task }>("/api/tasks", data),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useUpdateTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<TaskInput> & { status?: string } }) =>
      api.patch<{ task: Task }>(`/api/tasks/${id}`, data),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useDeleteTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/tasks/${id}`),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useCompleteTaskMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post(`/api/tasks/${id}/complete`),
    onSuccess: () => invalidateAll(queryClient),
  });
}

export function useTaskNotDoneMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post(`/api/tasks/${id}/not-done`),
    onSuccess: () => invalidateAll(queryClient),
  });
}
