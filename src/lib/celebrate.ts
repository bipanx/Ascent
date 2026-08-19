import { toast } from "sonner";
import { useCelebrationStore } from "@/stores/celebration-store";

interface CompletionLike {
  xpEarned?: number;
  coinsEarned?: number;
  leveledUp?: boolean;
  newLevel?: number;
  newBadges?: { key: string; name: string; icon: string }[];
}

/**
 * The single place every completion flow (habit, challenge check-in,
 * lesson) reports what it earned. Small rewards surface as a toast; a
 * level-up or badge unlock queues the bigger celebration dialog.
 */
export function celebrateCompletion(result: CompletionLike) {
  const parts: string[] = [];
  if (result.xpEarned) parts.push(`+${result.xpEarned} XP`);
  if (result.coinsEarned) parts.push(`+${result.coinsEarned} coins`);
  if (parts.length) toast.success(parts.join(" · "));

  if (result.newBadges?.length) {
    useCelebrationStore.getState().triggerBadges(result.newBadges);
  }
  if (result.leveledUp && result.newLevel) {
    useCelebrationStore.getState().triggerLevelUp(result.newLevel);
  }
}
