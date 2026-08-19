"use client";

import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { DynamicIcon } from "@/components/dynamic-icon";
import { useCelebrationStore } from "@/stores/celebration-store";

/** Mounted once in the authenticated app shell — renders whatever's queued in the celebration store. */
export function CelebrationOverlay() {
  const levelUp = useCelebrationStore((s) => s.levelUp);
  const badge = useCelebrationStore((s) => s.badgeQueue[0] ?? null);
  const dismissLevelUp = useCelebrationStore((s) => s.dismissLevelUp);
  const dismissBadge = useCelebrationStore((s) => s.dismissBadge);

  return (
    <>
      <Dialog open={!!levelUp} onOpenChange={(open) => !open && dismissLevelUp()}>
        <DialogContent className="max-w-sm text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-xp/15 motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:duration-500">
            <DynamicIcon name="ChevronsUp" className="h-10 w-10 text-xp" />
          </div>
          <DialogTitle className="mt-4 text-2xl">Level Up!</DialogTitle>
          <DialogDescription className="text-base">
            You&apos;re now <span className="font-semibold text-foreground">Level {levelUp?.newLevel}</span>. Your
            consistency is compounding — keep going.
          </DialogDescription>
        </DialogContent>
      </Dialog>

      <Dialog open={!!badge} onOpenChange={(open) => !open && dismissBadge()}>
        <DialogContent className="max-w-sm text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-coin/20 motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:duration-500">
            <DynamicIcon name={badge?.icon ?? "Trophy"} className="h-10 w-10 text-coin-foreground" />
          </div>
          <DialogTitle className="mt-4 text-2xl">Badge unlocked!</DialogTitle>
          <DialogDescription className="text-base">
            <span className="font-semibold text-foreground">{badge?.name}</span> is now yours. See it on your{" "}
            <a href="/rewards" className="underline underline-offset-4">
              Rewards
            </a>{" "}
            page.
          </DialogDescription>
        </DialogContent>
      </Dialog>
    </>
  );
}
