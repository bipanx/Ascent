import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

export interface PostAuthor {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  level: number;
}

export interface Post {
  id: string;
  type: string;
  content: string;
  metadata: unknown;
  createdAt: string;
  commentCount: number;
  supportCount: number;
  supportedByMe: boolean;
  author: PostAuthor;
}

export function usePosts(type?: string) {
  return useQuery({
    queryKey: ["community", "posts", type ?? "all"],
    queryFn: () => api.get<{ posts: Post[]; nextCursor: string | null }>(`/api/community/posts${type ? `?type=${type}` : ""}`),
  });
}

export function useCreatePost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { type: string; content: string; visibility?: string }) =>
      api.post<{ post: Post }>("/api/community/posts", data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["community", "posts"] }),
  });
}

export function useDeletePost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/community/posts/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["community", "posts"] }),
  });
}

export function useToggleSupport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (postId: string) => api.post<{ supported: boolean }>(`/api/community/posts/${postId}/support`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["community", "posts"] }),
  });
}

export interface Comment {
  id: string;
  content: string;
  parentId: string | null;
  createdAt: string;
  author: PostAuthor;
}

export function useComments(postId: string, enabled: boolean) {
  return useQuery({
    queryKey: ["community", "comments", postId],
    queryFn: () => api.get<{ comments: Comment[] }>(`/api/community/posts/${postId}/comments`),
    enabled,
  });
}

export function useCreateComment(postId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (content: string) => api.post<{ comment: Comment }>(`/api/community/posts/${postId}/comments`, { content }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["community", "comments", postId] });
      queryClient.invalidateQueries({ queryKey: ["community", "posts"] });
    },
  });
}

export function useReportContent() {
  return useMutation({
    mutationFn: (data: { targetType: string; postId?: string; commentId?: string; reason: string }) =>
      api.post("/api/community/report", data),
  });
}

export function useToggleFollow() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (username: string) => api.post<{ following: boolean }>(`/api/users/${username}/follow`),
    onSuccess: (_data, username) => {
      queryClient.invalidateQueries({ queryKey: ["profile", username] });
    },
  });
}
