import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { NoteInput } from "@/lib/validations/notes";

export interface Note {
  id: string;
  title: string | null;
  content: string;
  category: string;
  createdAt: string;
  updatedAt: string;
}

export function useNotes(category?: string, search?: string) {
  const params = new URLSearchParams();
  if (category && category !== "All") params.set("category", category);
  if (search) params.set("q", search);
  const qs = params.toString();

  return useQuery({
    queryKey: ["notes", category ?? "All", search ?? ""],
    queryFn: () => api.get<{ notes: Note[] }>(`/api/notes${qs ? `?${qs}` : ""}`),
  });
}

function invalidate(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: ["notes"] });
}

export function useCreateNote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<NoteInput>) => api.post<{ note: Note }>("/api/notes", data),
    onSuccess: () => invalidate(queryClient),
  });
}

export function useUpdateNote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<NoteInput> }) => api.patch<{ note: Note }>(`/api/notes/${id}`, data),
    onSuccess: () => invalidate(queryClient),
  });
}

export function useDeleteNote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/notes/${id}`),
    onSuccess: () => invalidate(queryClient),
  });
}

/** "Turn into manifestation" (spec §23) — returns a suggested affirmation, doesn't create anything itself. */
export function useSuggestManifestationFromNote() {
  return useMutation({
    mutationFn: (noteId: string) => api.post<{ suggestion: string }>(`/api/notes/${noteId}/manifest`),
  });
}
