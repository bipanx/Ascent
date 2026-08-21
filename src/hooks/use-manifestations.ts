import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { ManifestationInput } from "@/lib/validations/manifestations";

export interface Manifestation {
  id: string;
  content: string;
  category: string;
  frequency: string;
  status: string;
  isFavorite: boolean;
  startDate: string;
  endDate: string | null;
  lastShownAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export function useManifestations(status?: string) {
  return useQuery({
    queryKey: ["manifestations", status ?? "All"],
    queryFn: () => api.get<{ manifestations: Manifestation[] }>(`/api/manifestations${status ? `?status=${status}` : ""}`),
  });
}

function invalidate(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: ["manifestations"] });
  queryClient.invalidateQueries({ queryKey: ["dashboard"] });
}

export function useCreateManifestation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<ManifestationInput>) => api.post<{ manifestation: Manifestation }>("/api/manifestations", data),
    onSuccess: () => invalidate(queryClient),
  });
}

export function useUpdateManifestation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<ManifestationInput> & { status?: string } }) =>
      api.patch<{ manifestation: Manifestation }>(`/api/manifestations/${id}`, data),
    onSuccess: () => invalidate(queryClient),
  });
}

export function useDeleteManifestation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/manifestations/${id}`),
    onSuccess: () => invalidate(queryClient),
  });
}

export function useToggleFavoriteManifestation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post<{ manifestation: Manifestation }>(`/api/manifestations/${id}/favorite`),
    onSuccess: () => invalidate(queryClient),
  });
}

export function usePauseManifestation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post<{ manifestation: Manifestation }>(`/api/manifestations/${id}/pause`),
    onSuccess: () => invalidate(queryClient),
  });
}

export function useRandomManifestation() {
  return useMutation({
    mutationFn: () => api.post<{ manifestation: Manifestation | null }>("/api/manifestations/random"),
  });
}
