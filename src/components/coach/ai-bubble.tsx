"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DynamicIcon } from "@/components/dynamic-icon";
import { cn } from "@/lib/utils";
import { celebrateCompletion } from "@/lib/celebrate";
import { usePendingCheckIn, useRespondToCheckIn } from "@/hooks/use-check-in";
import { useNotifications } from "@/hooks/use-notifications";
import { START_DAILY_CAPTURE_EVENT } from "@/components/dashboard/capture-card";

type BubbleState = "idle" | "unread" | "reminder" | "important-task" | "ai-message" | "check-in";

const REMINDER_TYPES = new Set(["HABIT_REMINDER", "STREAK_REMINDER", "CHALLENGE_REMINDER", "COURSE_REMINDER"]);

const DOT_TONE: Record<BubbleState, string> = {
  idle: "hidden",
  unread: "bg-primary",
  reminder: "bg-streak",
  "important-task": "bg-destructive",
  "ai-message": "bg-ai",
  "check-in": "bg-destructive",
};

/**
 * Persistent floating AI assistant (spec §7) — present on every
 * authenticated page via AppShell. Clicking it opens the check-in popup
 * (DONE/NOT DONE/REPLY, spec §8-11) if one is pending, otherwise opens the
 * full AI Coach. Deliberately not a second chat surface: everything beyond
 * the check-in popup itself reuses the existing /coach page.
 */
export function AIBubble() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const { data: checkInData } = usePendingCheckIn();
  const { data: notifData } = useNotifications();
  const respond = useRespondToCheckIn();

  // Today-specific "daily update" prompt (spec) — the one deliberate,
  // additive exception to this component otherwise being pathname-unaware.
  const isDashboard = pathname === "/dashboard";
  const checkIn = checkInData?.checkIn ?? null;
  const unread = notifData?.notifications.filter((n) => !n.isRead) ?? [];
  const hasAiMessage = unread.some((n) => n.type === "AI_MOTIVATION");
  const hasReminder = unread.some((n) => REMINDER_TYPES.has(n.type));

  let state: BubbleState = "idle";
  if (checkIn) state = "check-in";
  else if (hasAiMessage) state = "ai-message";
  else if (checkInData?.hasImportantTask) state = "important-task";
  else if (hasReminder) state = "reminder";
  else if (unread.length > 0) state = "unread";

  // Derived rather than synced via an effect: if the pending check-in
  // disappears from under it (e.g. answered from another tab), the card
  // just stops rendering — no separate "close" state to keep in sync.
  const showCheckInCard = open && !!checkIn;
  const showCapturePrompt = open && !checkIn && isDashboard;
  const showCard = showCheckInCard || showCapturePrompt;

  useEffect(() => {
    if (!showCard) return;
    function onClickOutside(e: MouseEvent) {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [showCard]);

  function handleBubbleClick() {
    if (checkIn || isDashboard) {
      setOpen((v) => !v);
    } else {
      router.push("/coach");
    }
  }

  function handleCaptureChoice(voice: boolean) {
    setOpen(false);
    window.dispatchEvent(new CustomEvent(START_DAILY_CAPTURE_EVENT, { detail: { voice } }));
  }

  async function handleDone() {
    if (!checkIn) return;
    try {
      const result = await respond.mutateAsync({ id: checkIn.id, response: "DONE" });
      if (result.completion) celebrateCompletion(result.completion);
      else toast.success("Nice work!");
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't record that.");
    }
  }

  async function handleNotDone() {
    if (!checkIn) return;
    try {
      const result = await respond.mutateAsync({ id: checkIn.id, response: "NOT_DONE" });
      toast.message(result.message ?? "No problem — you can try again anytime.");
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  async function handleReply() {
    if (!checkIn) return;
    const id = checkIn.id;
    setOpen(false);
    try {
      await respond.mutateAsync({ id, response: "REPLIED" });
    } catch {
      // Still let them talk to the coach even if marking-replied failed.
    }
    router.push(`/coach?checkin=${id}`);
  }

  return (
    <>
      {showCapturePrompt && (
        <div
          ref={cardRef}
          className="fixed right-4 bottom-36 z-50 w-[calc(100%-2rem)] max-w-80 rounded-2xl border border-border bg-popover p-4 text-popover-foreground shadow-lg md:right-6 md:bottom-24"
        >
          <div className="mb-3 flex items-start gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ai/10 text-ai">
              <DynamicIcon name="Sparkles" className="h-4 w-4" />
            </div>
            <p className="text-sm font-medium">Want to give me your daily update?</p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" className="flex-1" onClick={() => handleCaptureChoice(true)}>
              <DynamicIcon name="Mic" className="h-3.5 w-3.5" /> Speak
            </Button>
            <Button size="sm" variant="outline" className="flex-1" onClick={() => handleCaptureChoice(false)}>
              <DynamicIcon name="Keyboard" className="h-3.5 w-3.5" /> Type
            </Button>
          </div>
        </div>
      )}

      {showCard && checkIn && (
        <div
          ref={cardRef}
          className="fixed right-4 bottom-36 z-50 w-[calc(100%-2rem)] max-w-80 rounded-2xl border border-border bg-popover p-4 text-popover-foreground shadow-lg md:right-6 md:bottom-24"
        >
          <div className="mb-3 flex items-start gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ai/10 text-ai">
              <DynamicIcon name="Sparkles" className="h-4 w-4" />
            </div>
            <p className="text-sm font-medium">{checkIn.question}</p>
          </div>
          {/* Done = emerald (positive), Not done = neutral, Reply = indigo (AI) — spec's own color mapping for this popup. */}
          <div className="flex gap-2">
            <Button
              size="sm"
              className="flex-1 bg-success text-success-foreground hover:bg-success/85"
              onClick={handleDone}
              disabled={respond.isPending}
            >
              Done
            </Button>
            <Button size="sm" variant="outline" className="flex-1" onClick={handleNotDone} disabled={respond.isPending}>
              Not done
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="text-ai hover:bg-ai/10 hover:text-ai"
              onClick={handleReply}
              disabled={respond.isPending}
            >
              Reply
            </Button>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={handleBubbleClick}
        aria-label={checkIn ? "AI check-in" : isDashboard ? "Tell Ascent about your day" : "Open AI Coach"}
        className={cn(
          "fixed right-4 bottom-20 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-ai text-ai-foreground shadow-[0_4px_24px_-4px_var(--ai)] transition-transform hover:scale-105 md:right-6 md:bottom-6"
        )}
      >
        <DynamicIcon name="Sparkles" className="h-6 w-6" />
        <span className={cn("absolute top-0.5 right-0.5 h-3 w-3 rounded-full border-2 border-background", DOT_TONE[state])} />
      </button>
    </>
  );
}
