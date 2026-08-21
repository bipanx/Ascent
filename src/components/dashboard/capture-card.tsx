"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { DynamicIcon } from "@/components/dynamic-icon";
import { useCapture, type CaptureItem } from "@/hooks/use-capture";
import { useSpeechToText } from "@/hooks/use-speech-to-text";
import { CaptureReview } from "./capture-review";

/**
 * Fired by the AI bubble's Today-specific "Want to give me your daily
 * update?" prompt (spec) — a window event rather than prop-drilling/refs
 * since AIBubble lives in the layout (src/components/layout/app-shell.tsx),
 * a sibling of this card's page content, not an ancestor.
 */
export const START_DAILY_CAPTURE_EVENT = "ascent:start-daily-capture";

/**
 * "Just Tell Ascent" (spec) — the primary Today-page entry point for AI
 * Daily Capture. Typing and speaking both feed this same textarea/submit
 * path; nothing is written to Habits/Tasks/Money until the review screen's
 * Confirm All.
 */
export function CaptureCard() {
  const [text, setText] = useState("");
  const [batch, setBatch] = useState<{ batchId: string; items: CaptureItem[] } | null>(null);
  const capture = useCapture();
  const speech = useSpeechToText();

  const displayText = speech.isListening ? [text, speech.transcript].filter(Boolean).join(" ") : text;

  useEffect(() => {
    function onStart(e: Event) {
      const detail = (e as CustomEvent<{ voice?: boolean }>).detail;
      document.getElementById("capture-card")?.scrollIntoView({ behavior: "smooth", block: "center" });
      if (detail?.voice && speech.isSupported) speech.start();
    }
    window.addEventListener(START_DAILY_CAPTURE_EVENT, onStart);
    return () => window.removeEventListener(START_DAILY_CAPTURE_EVENT, onStart);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit() {
    const value = displayText.trim();
    if (!value || capture.isPending) return;
    try {
      const result = await capture.mutateAsync(value);
      setBatch(result);
      setText("");
      speech.reset();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't understand that — try again.");
    }
  }

  function handleMicClick() {
    if (speech.isListening) {
      setText((prev) => [prev, speech.transcript].filter(Boolean).join(" "));
      speech.stop();
    } else {
      speech.start();
    }
  }

  if (batch) {
    return <CaptureReview initialItems={batch.items} onDone={() => setBatch(null)} />;
  }

  return (
    <Card id="capture-card">
      <CardContent className="space-y-3">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ai/15 text-ai">
            <DynamicIcon name="Sparkles" className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-heading text-base font-semibold">Just Tell Ascent</h2>
            <p className="text-xs text-muted-foreground">
              {capture.isPending ? "Understanding your day..." : "Tell me what happened today..."}
            </p>
          </div>
        </div>

        <Textarea
          value={displayText}
          onChange={(e) => setText(e.target.value)}
          placeholder="Woke up at 6, ate breakfast, went to the gym, paid my SIP..."
          rows={3}
          className="resize-none"
          disabled={capture.isPending}
        />

        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            variant={speech.isListening ? "default" : "outline"}
            size="sm"
            onClick={handleMicClick}
            disabled={!speech.isSupported}
            title={speech.isSupported ? undefined : "Voice input isn't supported in this browser — try Chrome or Edge."}
          >
            <DynamicIcon name={speech.isListening ? "Square" : "Mic"} className="h-4 w-4" />
            {speech.isListening ? "Listening..." : "Speak"}
          </Button>
          <Button type="button" onClick={handleSubmit} disabled={capture.isPending || !displayText.trim()}>
            {capture.isPending ? "Understanding your day..." : "Tell Ascent"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
