import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

export interface UserSettings {
  theme: string;
  locale: string;
  timezone: string;
  weekStartsOn: number;
  tier: string;
}

export interface NotificationPreference {
  habitReminders: boolean;
  streakReminders: boolean;
  challengeReminders: boolean;
  courseReminders: boolean;
  aiMotivation: boolean;
  communityInteraction: boolean;
  achievementAlerts: boolean;
  weeklyReview: boolean;
  budgetAlerts: boolean;
  savingsMilestones: boolean;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
}

export interface Profile {
  isPublic: boolean;
  publicHabits: boolean;
  publicAchievements: boolean;
  aiDataUsageConsent: boolean;
}

export function useSettings() {
  return useQuery({ queryKey: ["settings"], queryFn: () => api.get<{ settings: UserSettings }>("/api/settings") });
}

export function useUpdateSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<UserSettings>) => api.patch("/api/settings", data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["settings"] }),
  });
}

export function useNotificationPreferences() {
  return useQuery({
    queryKey: ["notification-preferences"],
    queryFn: () => api.get<{ preferences: NotificationPreference }>("/api/notifications/preferences"),
  });
}

export function useUpdateNotificationPreferences() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<NotificationPreference>) => api.patch("/api/notifications/preferences", data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notification-preferences"] }),
  });
}

export function useMyProfileSettings() {
  return useQuery({ queryKey: ["profile", "me"], queryFn: () => api.get<{ profile: Profile }>("/api/profile") });
}
