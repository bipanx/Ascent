import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

export function useDailyMotivation() {
  return useQuery({
    queryKey: ["ai", "motivation"],
    queryFn: () => api.post<{ motivation: string }>("/api/ai/motivation"),
    staleTime: 1000 * 60 * 30,
  });
}

export interface AIMessage {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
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
    queryFn: () => api.get<{ conversation: AIConversationDetail }>(`/api/ai/conversations/${id}`),
    enabled: !!id,
  });
}

export function useSendChatMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { conversationId: string | null; message: string }) =>
      api.post<{ conversationId: string; reply: string }>("/api/ai/chat", input),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["ai", "conversations"] });
      queryClient.invalidateQueries({ queryKey: ["ai", "conversation", variables.conversationId] });
    },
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
