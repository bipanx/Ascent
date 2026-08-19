"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { DynamicIcon } from "@/components/dynamic-icon";
import { cn } from "@/lib/utils";
import {
  useConversation,
  useConversations,
  useDeleteConversation,
  useSendChatMessage,
} from "@/hooks/use-ai";

const SUGGESTED_PROMPTS = [
  "Analyze my progress",
  "Why am I losing consistency?",
  "Create a 30-day plan",
  "Help me restart after missing my habits",
  "What should I focus on this week?",
  "How can I improve my morning routine?",
];

export function CoachClient() {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const { data: conversations } = useConversations();
  const { data: activeConversation, isLoading: loadingConversation } = useConversation(activeId);
  const sendMessage = useSendChatMessage();
  const deleteConversation = useDeleteConversation();

  const messages = activeConversation?.conversation.messages ?? [];

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, sendMessage.isPending]);

  async function handleSend(text?: string) {
    const message = (text ?? input).trim();
    if (!message || sendMessage.isPending) return;
    setInput("");
    try {
      const result = await sendMessage.mutateAsync({ conversationId: activeId, message });
      setActiveId(result.conversationId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "The coach couldn't respond. Please try again.");
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteConversation.mutateAsync(id);
      if (id === activeId) setActiveId(null);
    } catch {
      toast.error("Couldn't delete this conversation.");
    }
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-4rem)] max-w-3xl flex-col p-4 md:h-[calc(100vh-4rem)] md:p-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">Growth Coach</h1>
          <p className="text-sm text-muted-foreground">Ask about your real progress, streaks, and habits.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setActiveId(null)}>
            <DynamicIcon name="Plus" className="h-4 w-4" /> New
          </Button>
          <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
            <SheetTrigger className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-input px-2.5 text-sm font-medium hover:bg-muted">
              <DynamicIcon name="History" className="h-4 w-4" /> History
            </SheetTrigger>
            <SheetContent side="right">
              <SheetHeader>
                <SheetTitle>Conversations</SheetTitle>
              </SheetHeader>
              <div className="space-y-1 px-4 pb-4">
                {!conversations?.conversations.length && (
                  <p className="text-sm text-muted-foreground">No conversations yet.</p>
                )}
                {conversations?.conversations.map((c) => (
                  <div
                    key={c.id}
                    className={cn(
                      "group flex items-center gap-1 rounded-lg px-2 py-2 text-sm",
                      c.id === activeId ? "bg-muted font-medium" : "hover:bg-muted/60"
                    )}
                  >
                    <button
                      className="min-w-0 flex-1 truncate text-left"
                      onClick={() => {
                        setActiveId(c.id);
                        setHistoryOpen(false);
                      }}
                    >
                      {c.title}
                    </button>
                    <button
                      className="shrink-0 text-muted-foreground opacity-0 group-hover:opacity-100"
                      onClick={() => handleDelete(c.id)}
                      aria-label="Delete conversation"
                    >
                      <DynamicIcon name="Trash2" className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto rounded-2xl border border-border bg-card p-4">
        {activeId && loadingConversation ? (
          <Skeleton className="h-24" />
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <DynamicIcon name="Sparkles" className="h-6 w-6" />
            </div>
            <p className="max-w-xs text-sm text-muted-foreground">Ask your coach anything about your progress.</p>
            <div className="flex flex-wrap justify-center gap-2">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => handleSend(prompt)}
                  className="rounded-full border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <div key={m.id} className={cn("flex", m.role === "USER" ? "justify-end" : "justify-start")}>
              <div
                className={cn(
                  "max-w-[85%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap",
                  m.role === "USER" ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"
                )}
              >
                {m.content}
              </div>
            </div>
          ))
        )}
        {sendMessage.isPending && (
          <div className="flex justify-start">
            <div className="flex items-center gap-1 rounded-2xl bg-muted px-4 py-3">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.3s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.15s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground" />
            </div>
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="mt-3 flex items-end gap-2"
      >
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          placeholder="Ask your coach anything..."
          rows={1}
          className="max-h-32 min-h-11 flex-1 resize-none"
        />
        <Button type="submit" size="icon" disabled={sendMessage.isPending || !input.trim()}>
          <DynamicIcon name="Send" className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}
