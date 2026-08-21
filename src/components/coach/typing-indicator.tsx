"use client";

import { useEffect, useState } from "react";
import { DynamicIcon } from "@/components/dynamic-icon";

// Cycles while the reply is in flight — a bit of texture instead of a bare
// spinner, and honest about there being real work happening server-side
// (classification, then whichever branch of AIService.chat runs) even
// though the exact words are cosmetic, not a live trace of that work.
const TYPING_PHRASES = ["Thinking", "Analyzing your progress", "Finding the right words", "Adding it up", "Putting this together"];

export function TypingIndicator() {
  const [phraseIndex, setPhraseIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setPhraseIndex((i) => (i + 1) % TYPING_PHRASES.length), 1500);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="flex items-end gap-2">
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ai/15 text-ai">
        <DynamicIcon name="Sparkles" className="h-3.5 w-3.5" />
      </div>
      <div className="flex items-center gap-2 rounded-2xl rounded-bl-sm bg-muted px-4 py-2.5">
        <span className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.3s]" />
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.15s]" />
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground" />
        </span>
        <span className="text-xs text-muted-foreground">{TYPING_PHRASES[phraseIndex]}…</span>
      </div>
    </div>
  );
}
