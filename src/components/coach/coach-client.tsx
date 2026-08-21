"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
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
  type AIMessage,
  type ChatAttachment,
  type PendingAction,
} from "@/hooks/use-ai";
import { useCheckInDetail } from "@/hooks/use-check-in";
import { useVoiceRecorder } from "@/hooks/use-voice-recorder";
import { ActionProposalCard } from "./action-proposal-card";
import { TypingIndicator } from "./typing-indicator";
import { AttachmentPreview, AttachmentBubbleContent } from "./chat-attachment";

const SUGGESTED_PROMPTS = [
  "Analyze my progress",
  "Why am I losing consistency?",
  "Create a 30-day plan",
  "Help me restart after missing my habits",
  "What should I focus on this week?",
  "How can I improve my morning routine?",
];

const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

export function CoachClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [attachment, setAttachment] = useState<ChatAttachment | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  // Shown immediately on send, before the real message round-trips back —
  // otherwise the composer clears but nothing appears until the reply
  // lands, which reads as the app having eaten the message.
  const [pendingUserMessage, setPendingUserMessage] = useState<{ content: string; attachment: ChatAttachment | null } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Arrived via a check-in's REPLY button (spec §11) — carries context into
  // the next message so the user never has to repeat the question. Cleared
  // once used or explicitly dismissed.
  const [checkInId, setCheckInId] = useState<string | null>(() => searchParams.get("checkin"));
  const { data: checkInDetail } = useCheckInDetail(checkInId);
  const scrollRef = useRef<HTMLDivElement>(null);

  const { data: conversations } = useConversations();
  const { data: activeConversation, isLoading: loadingConversation } = useConversation(activeId);
  const sendMessage = useSendChatMessage();
  const deleteConversation = useDeleteConversation();
  const voiceRecorder = useVoiceRecorder();

  const messages = activeConversation?.conversation.messages ?? [];

  // Locally tracked so a just-proposed action shows immediately without
  // waiting on the conversation refetch, and so Confirm/Cancel can remove
  // it from view right away. Reseeded — by adjusting state during render
  // rather than in an effect, see src/components/habits/habit-form-dialog.tsx
  // for the same pattern — whenever the server's pendingActions for this
  // conversation change (spec §13 — outstanding proposals must survive a reload).
  const [prevServerPending, setPrevServerPending] = useState(activeConversation?.pendingActions);
  const [localPendingActions, setLocalPendingActions] = useState<PendingAction[]>(
    activeConversation?.pendingActions ?? []
  );
  if (activeConversation?.pendingActions !== prevServerPending) {
    setPrevServerPending(activeConversation?.pendingActions);
    setLocalPendingActions(activeConversation?.pendingActions ?? []);
  }

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, sendMessage.isPending, localPendingActions.length]);

  // Arrived via an "Ask AI" entry point elsewhere in the app (e.g. the
  // habit detail page's canned-question dropdown, spec §28) — auto-sends
  // the question once on mount, then clears the param so a refresh/back
  // doesn't resend it. Deliberately runs once at mount, mirroring the
  // `checkin` param's own read-once-then-clear pattern below.
  useEffect(() => {
    const ask = searchParams.get("ask");
    if (ask) {
      handleSend(ask);
      router.replace("/coach");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow picking the same file again later
    if (!file) return;

    if (file.size > MAX_ATTACHMENT_BYTES) {
      toast.error(`"${file.name}" is too large — attachments are limited to 4 MB.`);
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      setAttachment({ name: file.name, type: file.type || "application/octet-stream", size: file.size, dataUrl });
    } catch {
      toast.error("Couldn't read that file. Please try another.");
    }
  }

  async function handleStartRecording() {
    if (!voiceRecorder.isSupported) {
      toast.error("Voice recording isn't supported in this browser.");
      return;
    }
    try {
      await voiceRecorder.start();
    } catch {
      toast.error("Couldn't access your microphone. Check your browser's permission for this site.");
    }
  }

  async function handleFinishRecording() {
    const clip = await voiceRecorder.stop();
    if (!clip) return;
    if (clip.size > MAX_ATTACHMENT_BYTES) {
      toast.error("That recording is too long — try a shorter one.");
      return;
    }
    setAttachment({
      name: `Voice message (${Math.max(1, Math.round(clip.durationSeconds))}s)`,
      type: clip.type,
      size: clip.size,
      dataUrl: clip.dataUrl,
    });
  }

  async function handleSend(text?: string) {
    const message = (text ?? input).trim();
    if ((!message && !attachment) || sendMessage.isPending) return;

    setInput("");
    const sentAttachment = attachment;
    setAttachment(null);
    setPendingUserMessage({ content: message, attachment: sentAttachment });

    const usedCheckInId = checkInId;
    try {
      const result = await sendMessage.mutateAsync({ conversationId: activeId, message, checkInId: usedCheckInId, attachment: sentAttachment });
      setActiveId(result.conversationId);
      if (result.proposedAction) {
        setLocalPendingActions((prev) => [...prev, { ...result.proposedAction!, status: "PROPOSED" }]);
      }
      // Context only applies to the message that's actually replying to it.
      if (usedCheckInId) {
        setCheckInId(null);
        router.replace("/coach");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "The coach couldn't respond. Please try again.");
      // Give the message back so nothing typed is lost on failure.
      setInput(message);
      setAttachment(sentAttachment);
    } finally {
      setPendingUserMessage(null);
    }
  }

  function resolveAction(id: string) {
    setLocalPendingActions((prev) => prev.filter((a) => a.id !== id));
  }

  async function handleDelete(id: string) {
    try {
      await deleteConversation.mutateAsync(id);
      if (id === activeId) setActiveId(null);
    } catch {
      toast.error("Couldn't delete this conversation.");
    }
  }

  const lastUserMessageId = [...messages].reverse().find((m) => m.role === "USER")?.id;

  return (
    <div className="mx-auto flex h-[calc(100vh-4rem)] max-w-3xl flex-col p-4 md:h-[calc(100vh-4rem)] md:p-6">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ai/15 text-ai">
            <DynamicIcon name="Sparkles" className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-heading text-lg font-semibold tracking-tight">Growth Coach</h1>
            <p className="text-xs text-muted-foreground">
              {sendMessage.isPending ? "typing…" : "Ask about your real progress, streaks, and habits."}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
            <SheetTrigger className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-input px-2.5 text-sm font-medium hover:bg-muted">
              <DynamicIcon name="Clock" className="h-4 w-4" /> History
            </SheetTrigger>
            <SheetContent side="right">
              <SheetHeader>
                <SheetTitle>Conversations</SheetTitle>
              </SheetHeader>
              <div className="px-4 pb-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => {
                    setActiveId(null);
                    setHistoryOpen(false);
                  }}
                >
                  <DynamicIcon name="Plus" className="h-4 w-4" /> New conversation
                </Button>
              </div>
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

      <div ref={scrollRef} className="flex-1 space-y-1 overflow-y-auto rounded-2xl border border-border bg-card p-4">
        {activeId && loadingConversation ? (
          <Skeleton className="h-24" />
        ) : messages.length === 0 && !pendingUserMessage ? (
          <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-ai/10 text-ai">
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
          messages.map((m, i) => {
            const prev = messages[i - 1];
            const next = messages[i + 1];
            const firstInGroup = !prev || prev.role !== m.role;
            const lastInGroup = !next || next.role !== m.role;
            return (
              <MessageBubble
                key={m.id}
                message={m}
                firstInGroup={firstInGroup}
                lastInGroup={lastInGroup}
                showSent={m.role === "USER" && m.id === lastUserMessageId}
              />
            );
          })
        )}

        {pendingUserMessage && (
          <div className={cn("flex justify-end", messages.length > 0 && "mt-3")}>
            <div className="max-w-[85%]">
              <div className="space-y-1.5 rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 text-sm text-primary-foreground opacity-80">
                {pendingUserMessage.attachment && (
                  <AttachmentBubbleContent
                    name={pendingUserMessage.attachment.name}
                    type={pendingUserMessage.attachment.type}
                    size={pendingUserMessage.attachment.size}
                    url={pendingUserMessage.attachment.dataUrl}
                  />
                )}
                {pendingUserMessage.content && <p className="whitespace-pre-wrap">{pendingUserMessage.content}</p>}
              </div>
              <p className="mt-1 flex items-center justify-end gap-1 text-[11px] text-muted-foreground">
                Sending
                <DynamicIcon name="Clock" className="h-3 w-3 animate-pulse" />
              </p>
            </div>
          </div>
        )}

        {localPendingActions.map((action) => (
          <div key={action.id} className="mt-3 flex justify-start">
            <ActionProposalCard action={action} onResolved={() => resolveAction(action.id)} />
          </div>
        ))}

        {sendMessage.isPending && (
          <div className="mt-3">
            <TypingIndicator />
          </div>
        )}
      </div>

      {checkInId && checkInDetail?.checkIn && (
        <div className="mt-3 flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-xs">
          <DynamicIcon name="Reply" className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate text-muted-foreground">
            Replying to: <span className="text-foreground">{checkInDetail.checkIn.question}</span>
          </span>
          <button
            type="button"
            onClick={() => {
              setCheckInId(null);
              router.replace("/coach");
            }}
            className="shrink-0 text-muted-foreground hover:text-foreground"
            aria-label="Dismiss"
          >
            <DynamicIcon name="X" className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {attachment && (
        <div className="mt-3">
          <AttachmentPreview {...attachment} onRemove={() => setAttachment(null)} />
        </div>
      )}

      {voiceRecorder.isRecording ? (
        <div className="mt-3 flex items-center gap-2 rounded-3xl border border-border bg-muted/40 p-1.5 pl-4">
          <span className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-destructive" />
          <span className="flex-1 text-sm font-medium tabular-nums">
            {Math.floor(voiceRecorder.elapsedSeconds / 60)}:{String(Math.floor(voiceRecorder.elapsedSeconds % 60)).padStart(2, "0")}
          </span>
          <button
            type="button"
            onClick={voiceRecorder.cancel}
            aria-label="Cancel recording"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
          >
            <DynamicIcon name="Trash2" className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleFinishRecording}
            aria-label="Stop recording"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground hover:bg-primary/80"
          >
            <DynamicIcon name="Check" className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="mt-3 flex items-end gap-1.5 rounded-3xl border border-border bg-muted/40 p-1.5"
        >
          <input ref={fileInputRef} type="file" onChange={handleFileSelect} className="hidden" accept="image/*,.pdf,.doc,.docx,.txt,.csv" />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Attach a file"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground hover:bg-primary/80"
          >
            <DynamicIcon name="Plus" className="h-5 w-5" />
          </button>
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="Message your coach..."
            rows={1}
            className="max-h-32 min-h-9 flex-1 resize-none border-none bg-transparent px-2 py-1.5 shadow-none focus-visible:ring-0"
          />
          <button
            type="button"
            onClick={handleStartRecording}
            aria-label="Record a voice message"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <DynamicIcon name="Mic" className="h-4 w-4" />
          </button>
          <Button
            type="submit"
            size="icon"
            className="shrink-0 rounded-full"
            disabled={sendMessage.isPending || (!input.trim() && !attachment)}
          >
            <DynamicIcon name="Send" className="h-4 w-4" />
          </Button>
        </form>
      )}
    </div>
  );
}

function MessageBubble({
  message,
  firstInGroup,
  lastInGroup,
  showSent,
}: {
  message: AIMessage;
  firstInGroup: boolean;
  lastInGroup: boolean;
  showSent: boolean;
}) {
  const isUser = message.role === "USER";

  return (
    <div className={cn("flex items-end gap-2", isUser ? "justify-end" : "justify-start", firstInGroup && "mt-3")}>
      {!isUser && (
        <div className={cn("h-7 w-7 shrink-0", lastInGroup ? "visible" : "invisible")}>
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-ai/15 text-ai">
            <DynamicIcon name="Sparkles" className="h-3.5 w-3.5" />
          </div>
        </div>
      )}

      <div className="max-w-[85%]">
        <div
          className={cn(
            "space-y-1.5 rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap",
            isUser ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
            isUser && lastInGroup && "rounded-br-sm",
            !isUser && lastInGroup && "rounded-bl-sm"
          )}
        >
          {message.attachmentUrl && message.attachmentName && (
            <AttachmentBubbleContent
              name={message.attachmentName}
              type={message.attachmentType ?? "application/octet-stream"}
              size={message.attachmentSize}
              url={message.attachmentUrl}
            />
          )}
          {message.content && <p>{message.content}</p>}
        </div>

        {lastInGroup && (
          <p className={cn("mt-1 flex items-center gap-1 text-[11px] text-muted-foreground", isUser ? "justify-end" : "justify-start")}>
            {timeLabel(message.createdAt)}
            {isUser && showSent && <DynamicIcon name="CheckCheck" className="h-3.5 w-3.5 text-ai" />}
          </p>
        )}
      </div>
    </div>
  );
}
