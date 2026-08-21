import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

export interface CaptureClarificationOption {
  label: string;
  resolvedType: string;
  patch?: Record<string, unknown>;
}

/** One extracted item — the flattened shape returned by /api/ai/capture (type-specific fields vary; consumers narrow on `type`). */
export interface CaptureItem {
  id: string;
  status: "PENDING_REVIEW" | "CONFIRMED" | "DISMISSED";
  type: string;
  sourceText: string;
  confidence: number;
  needsClarification: boolean;
  clarificationOptions?: CaptureClarificationOption[];
  time?: string | null;
  title?: string;
  content?: string;
  quantity?: number;
  unit?: string;
  durationMinutes?: number;
  amount?: number;
  category?: string;
  subType?: string;
  payee?: string;
  investmentType?: string;
  value?: number;
  matchedEntity?: { type: "HABIT" | "INVESTMENT"; id: string; label: string } | null;
  resultType?: string;
  resultId?: string;
}

export interface CaptureResponse {
  batchId: string;
  items: CaptureItem[];
}

export interface ConfirmResultEntry {
  itemId: string;
  ok: boolean;
  resultType?: string;
  resultId?: string;
  error?: string;
}

/** "Just Tell Ascent" — decomposes one paragraph into several reviewable items. Nothing is written to Habits/Tasks/Money yet. */
export function useCapture() {
  return useMutation({
    mutationFn: (text: string) => api.post<CaptureResponse>("/api/ai/capture", { text }),
  });
}

export function useEditCaptureItem() {
  return useMutation({
    mutationFn: ({ id, patch, type }: { id: string; patch: Record<string, unknown>; type?: string }) =>
      api.patch<CaptureItem>(`/api/ai/capture/${id}`, { patch, type }),
  });
}

export function useDismissCaptureItem() {
  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/ai/capture/${id}`),
  });
}

export function useConfirmCaptureItems() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (itemIds: string[]) => api.post<{ results: ConfirmResultEntry[] }>("/api/ai/capture/confirm", { itemIds }),
    onSuccess: () => {
      // Same invalidation set useConfirmAction already uses — a confirmed
      // capture item can touch any of these modules.
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["habits"] });
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["money"] });
      queryClient.invalidateQueries({ queryKey: ["notes"] });
    },
  });
}
