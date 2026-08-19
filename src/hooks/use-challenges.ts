import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

export interface ChallengeSummary {
  id: string;
  title: string;
  description: string;
  category: string;
  durationDays: number;
  xpReward: number;
  coinReward: number;
  isFeatured: boolean;
  participantCount: number;
  myParticipation: { status: string; progress: number } | null;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  progress: number;
  daysCompleted: number;
  status: string;
}

export interface ChallengeDetail {
  challenge: {
    id: string;
    title: string;
    description: string;
    category: string;
    durationDays: number;
    xpReward: number;
    coinReward: number;
  };
  myParticipation: { status: string; progress: number; daysCompleted: number } | null;
  leaderboard: LeaderboardEntry[];
}

export function useChallenges() {
  return useQuery({ queryKey: ["challenges"], queryFn: () => api.get<{ challenges: ChallengeSummary[] }>("/api/challenges") });
}

export function useChallenge(id: string) {
  return useQuery({ queryKey: ["challenge", id], queryFn: () => api.get<ChallengeDetail>(`/api/challenges/${id}`), enabled: !!id });
}

function invalidate(queryClient: ReturnType<typeof useQueryClient>, id?: string) {
  queryClient.invalidateQueries({ queryKey: ["challenges"] });
  if (id) queryClient.invalidateQueries({ queryKey: ["challenge", id] });
}

export function useJoinChallenge() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post(`/api/challenges/${id}/join`),
    onSuccess: (_d, id) => invalidate(queryClient, id),
  });
}

export function useLeaveChallenge() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post(`/api/challenges/${id}/leave`),
    onSuccess: (_d, id) => invalidate(queryClient, id),
  });
}

export interface CheckInResult {
  progress: number;
  daysCompleted: number;
  isComplete: boolean;
  leveledUp: boolean;
  newLevel: number;
}

export function useCheckInChallenge() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post<CheckInResult>(`/api/challenges/${id}/check-in`),
    onSuccess: (_d, id) => invalidate(queryClient, id),
  });
}
