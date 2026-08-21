import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

export interface PendingCheckIn {
  id: string;
  kind: string;
  question: string;
  habitId: string | null;
  taskId: string | null;
}

export interface CheckInDetail extends PendingCheckIn {
  response: string | null;
}

/** Polls for the one check-in the floating AI bubble should show right now (spec §8/§17). */
export function usePendingCheckIn() {
  return useQuery({
    queryKey: ["ai", "check-in"],
    queryFn: () => api.get<{ checkIn: PendingCheckIn | null; hasImportantTask: boolean }>("/api/ai/check-in"),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
}

export function useCheckInDetail(id: string | null) {
  return useQuery({
    queryKey: ["ai", "check-in", id],
    queryFn: () => api.get<{ checkIn: CheckInDetail }>(`/api/ai/check-in/${id}`),
    enabled: !!id,
  });
}

export interface CheckInResponseResult {
  response: "DONE" | "NOT_DONE" | "REPLIED";
  completion: { xpEarned?: number; coinsEarned?: number; leveledUp?: boolean; newLevel?: number; newBadges?: { key: string; name: string; icon: string }[] } | null;
  message: string | null;
}

export function useRespondToCheckIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, response }: { id: string; response: "DONE" | "NOT_DONE" | "REPLIED" }) =>
      api.post<CheckInResponseResult>(`/api/ai/check-in/${id}/respond`, { response }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ai", "check-in"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["habits"] });
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["progress"] });
    },
  });
}
