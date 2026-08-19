import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

export interface AdminStats {
  userCount: number;
  postCount: number;
  openReportCount: number;
  challengeCount: number;
  courseCount: number;
  habitCompletionsToday: number;
}

export function useAdminStats() {
  return useQuery({ queryKey: ["admin", "stats"], queryFn: () => api.get<AdminStats>("/api/admin/stats") });
}

export interface AdminUser {
  id: string;
  email: string;
  role: string;
  createdAt: string;
  emailVerified: string | null;
  profile: { username: string; displayName: string; level: number } | null;
}

export function useAdminUsers() {
  return useQuery({ queryKey: ["admin", "users"], queryFn: () => api.get<{ users: AdminUser[] }>("/api/admin/users") });
}

export interface AdminReport {
  id: string;
  targetType: string;
  reason: string;
  details: string | null;
  status: string;
  createdAt: string;
  reporter: { profile: { displayName: string } | null };
  post: { id: string; content: string; type: string } | null;
  comment: { id: string; content: string } | null;
}

export function useAdminReports() {
  return useQuery({ queryKey: ["admin", "reports"], queryFn: () => api.get<{ reports: AdminReport[] }>("/api/admin/reports") });
}

export function useUpdateReportStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.patch(`/api/admin/reports/${id}`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "reports"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "stats"] });
    },
  });
}
