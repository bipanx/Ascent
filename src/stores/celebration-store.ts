import { create } from "zustand";

export interface BadgeUnlock {
  key: string;
  name: string;
  icon: string;
}

interface CelebrationState {
  levelUp: { newLevel: number } | null;
  badgeQueue: BadgeUnlock[];
  triggerLevelUp: (newLevel: number) => void;
  triggerBadges: (badges: BadgeUnlock[]) => void;
  dismissLevelUp: () => void;
  dismissBadge: () => void;
}

/**
 * Global celebration state (spec §30 microinteractions). Any mutation
 * anywhere in the app (habit completion, challenge check-in, lesson
 * completion) can trigger a level-up or badge-unlock celebration through
 * `celebrateCompletion()` (src/lib/celebrate.ts) without needing to know
 * where the overlay is mounted — a single <CelebrationOverlay /> in the
 * app shell renders whatever's queued here.
 */
export const useCelebrationStore = create<CelebrationState>((set) => ({
  levelUp: null,
  badgeQueue: [],
  triggerLevelUp: (newLevel) => set({ levelUp: { newLevel } }),
  triggerBadges: (badges) => set((s) => ({ badgeQueue: [...s.badgeQueue, ...badges] })),
  dismissLevelUp: () => set({ levelUp: null }),
  dismissBadge: () => set((s) => ({ badgeQueue: s.badgeQueue.slice(1) })),
}));
