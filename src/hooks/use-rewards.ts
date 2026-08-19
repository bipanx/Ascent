import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { XPProgress } from "@/lib/gamification";

export interface BadgeItem {
  id: string;
  key: string;
  name: string;
  description: string;
  icon: string;
  category: string;
  unlocked: boolean;
  unlockedAt: string | null;
}

export interface Transaction {
  id: string;
  amount: number;
  reason: string;
  sourceType: string;
  createdAt: string;
}

export interface RewardsResponse {
  profile: { level: number; xp: number; coins: number; xpProgress: XPProgress };
  badges: BadgeItem[];
  xpHistory: Transaction[];
  coinHistory: Transaction[];
}

export function useRewards() {
  return useQuery({
    queryKey: ["rewards"],
    queryFn: () => api.get<RewardsResponse>("/api/rewards"),
  });
}
