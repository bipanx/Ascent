import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { ClassificationType, ProposedAction } from "@/lib/validations/ai-actions";

export interface PendingAction {
  id: string;
  actionType: string;
  payload: ProposedAction;
  status: string;
}

export interface DailyPlan {
  summary: string;
  highlightedTaskIds: string[];
  highlightedHabitIds: string[];
  generatedAt: string;
}

/** The Today page's AI-generated "Good morning" summary (spec §15) — generated once per day, cached server-side. */
export function useDailyPlan() {
  return useQuery({
    queryKey: ["ai", "daily-plan"],
    queryFn: () => api.get<{ plan: DailyPlan }>("/api/ai/daily-plan"),
    staleTime: 1000 * 60 * 30,
  });
}

export function useDailyMotivation() {
  return useQuery({
    queryKey: ["ai", "motivation"],
    queryFn: () => api.post<{ motivation: string }>("/api/ai/motivation"),
    staleTime: 1000 * 60 * 30,
  });
}

export interface ChatAttachment {
  name: string;
  type: string;
  size: number;
  dataUrl: string;
}

export interface AIMessage {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
  attachmentUrl: string | null;
  attachmentName: string | null;
  attachmentType: string | null;
  attachmentSize: number | null;
  createdAt: string;
}

export interface AIConversationDetail {
  id: string;
  title: string;
  messages: AIMessage[];
}

export interface ConversationSummary {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export function useConversations() {
  return useQuery({
    queryKey: ["ai", "conversations"],
    queryFn: () => api.get<{ conversations: ConversationSummary[] }>("/api/ai/conversations"),
  });
}

export function useConversation(id: string | null) {
  return useQuery({
    queryKey: ["ai", "conversation", id],
    queryFn: () =>
      api.get<{ conversation: AIConversationDetail; pendingActions: PendingAction[] }>(`/api/ai/conversations/${id}`),
    enabled: !!id,
  });
}

export interface ChatResponse {
  conversationId: string;
  reply: string;
  classification: ClassificationType;
  proposedAction: { id: string; actionType: string; payload: ProposedAction } | null;
}

export function useSendChatMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      conversationId: string | null;
      message: string;
      checkInId?: string | null;
      attachment?: ChatAttachment | null;
    }) => api.post<ChatResponse>("/api/ai/chat", input),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["ai", "conversations"] });
      queryClient.invalidateQueries({ queryKey: ["ai", "conversation", variables.conversationId] });
    },
  });
}

/** Confirm/Change/Cancel — the spec §13 action-proposal flow. */
export function useConfirmAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post<{ ok: true; resultType: string; resultId: string }>(`/api/ai/actions/${id}/confirm`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ai"] });
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["habits"] });
      queryClient.invalidateQueries({ queryKey: ["goals"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["money"] });
    },
  });
}

export function useCancelAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post(`/api/ai/actions/${id}/cancel`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["ai"] }),
  });
}

export function useUpdateAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<ProposedAction> }) =>
      api.patch<{ action: PendingAction }>(`/api/ai/actions/${id}`, { payload }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["ai"] }),
  });
}

export function useDeleteConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/ai/conversations/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["ai", "conversations"] }),
  });
}

export function useAnalyzeProgress() {
  return useMutation({
    mutationFn: () => api.post<{ analysis: string }>("/api/ai/analyze-progress"),
  });
}
