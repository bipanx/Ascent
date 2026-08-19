import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

export interface PublicProfile {
  userId: string;
  username: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  level: number;
  xp: number;
  isSelf: boolean;
  isFollowing: boolean;
  followerCount: number;
  followingCount: number;
  streak: { current: number; best: number } | null;
  badges: { key: string; name: string; icon: string; unlockedAt: string }[];
  completedChallenges: string[];
  habits: { name: string; category: string; currentStreak: number }[];
}

export function usePublicProfile(username: string) {
  return useQuery({
    queryKey: ["profile", username],
    queryFn: () => api.get<{ profile: PublicProfile }>(`/api/users/${username}`),
    enabled: !!username,
  });
}

export function useUpdateMyProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      displayName?: string;
      bio?: string | null;
      isPublic?: boolean;
      publicHabits?: boolean;
      publicAchievements?: boolean;
      aiDataUsageConsent?: boolean;
    }) => api.patch("/api/profile", data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["profile"] }),
  });
}
