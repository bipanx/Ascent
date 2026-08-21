"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DynamicIcon } from "@/components/dynamic-icon";
import { cn } from "@/lib/utils";
import {
  useEditCaptureItem,
  useDismissCaptureItem,
  useConfirmCaptureItems,
  type CaptureItem,
  type CaptureClarificationOption,
} from "@/hooks/use-capture";

const TYPE_ICON: Record<string, string> = {
  HABIT_COMPLETION: "Flame",
  TASK: "SquareCheck",
  EVENT: "CalendarClock",
  FOOD_LOG: "UtensilsCrossed",
  HEALTH_ACTIVITY: "HeartPulse",
  WATER_LOG: "GlassWater",
  FINANCIAL_TRANSACTION: "Wallet",
  NOTE: "NotebookPen",
  WAKE_EVENT: "Sun",
  SLEEP_EVENT: "Moon",
  MEASUREMENT: "Ruler",
};

const TYPE_LABEL: Record<string, string> = {
  HABIT_COMPLETION: "Habit",
  TASK: "Task",
  EVENT: "Event",
  FOOD_LOG: "Food",
  HEALTH_ACTIVITY: "Activity",
  WATER_LOG: "Health",
  FINANCIAL_TRANSACTION: "Money",
  NOTE: "Note",
  WAKE_EVENT: "Routine",
  SLEEP_EVENT: "Routine",
  MEASUREMENT: "Health",
};

function itemDetail(item: CaptureItem): string | null {
  if (item.type === "FINANCIAL_TRANSACTION" && item.amount != null) {
    const sign = item.subType === "INCOME" ? "+" : "−";
    return `${sign}NPR ${item.amount.toLocaleString()}`;
  }
  if (item.quantity != null) return `${item.quantity}${item.unit ? ` ${item.unit}` : ""}`;
  if (item.value != null) return `${item.value}${item.unit ? ` ${item.unit}` : ""}`;
  return null;
}

function itemTitle(item: CaptureItem): string {
  return item.title || item.content || item.sourceText;
}

/** "Here's what I understood" — the editable review screen (spec's core confirmation UI). Nothing here is written to Habits/Tasks/Money until Confirm All. */
export function CaptureReview({ initialItems, onDone }: { initialItems: CaptureItem[]; onDone: () => void }) {
  const [items, setItems] = useState(initialItems);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const editItem = useEditCaptureItem();
  const dismissItem = useDismissCaptureItem();
  const confirmItems = useConfirmCaptureItems();

  const pending = items.filter((i) => i.status === "PENDING_REVIEW");
  const readyToConfirm = pending.filter((i) => !i.needsClarification);
  const needsClarificationCount = pending.length - readyToConfirm.length;

  function updateLocal(id: string, patch: Partial<CaptureItem>) {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  }

  async function handleRemove(id: string) {
    try {
      await dismissItem.mutateAsync(id);
      setItems((prev) => prev.filter((i) => i.id !== id));
    } catch {
      toast.error("Couldn't remove this item.");
    }
  }

  async function handleClarify(id: string, option: CaptureClarificationOption) {
    try {
      const updated = await editItem.mutateAsync({ id, patch: { ...option.patch, needsClarification: false }, type: option.resolvedType });
      updateLocal(id, updated);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't update this item.");
    }
  }

  async function handleSaveEdit(id: string, patch: Record<string, unknown>) {
    try {
      const updated = await editItem.mutateAsync({ id, patch });
      updateLocal(id, updated);
      setEditingId(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save your changes.");
    }
  }

  async function handleConfirmAll() {
    if (readyToConfirm.length === 0) return;
    try {
      const { results } = await confirmItems.mutateAsync(readyToConfirm.map((i) => i.id));
      const nextErrors: Record<string, string> = {};
      const confirmedIds = new Set<string>();
      for (const r of results) {
        if (r.ok) confirmedIds.add(r.itemId);
        else nextErrors[r.itemId] = r.error ?? "Couldn't confirm this item.";
      }
      setItems((prev) => prev.filter((i) => !confirmedIds.has(i.id)));
      setErrors(nextErrors);
      if (confirmedIds.size > 0) toast.success(`${confirmedIds.size} item${confirmedIds.size === 1 ? "" : "s"} added.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't confirm these items.");
    }
  }

  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-heading text-base font-semibold">Here&apos;s what I understood</h2>
            {needsClarificationCount > 0 && (
              <p className="mt-0.5 text-xs font-medium text-destructive">
                {needsClarificationCount} item{needsClarificationCount === 1 ? "" : "s"} need{needsClarificationCount === 1 ? "s" : ""} clarification
              </p>
            )}
          </div>
          <button type="button" onClick={onDone} className="shrink-0 text-sm text-muted-foreground hover:text-foreground">
            Close
          </button>
        </div>

        {pending.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">All done — nothing left to review.</p>
        ) : (
          <div className="space-y-2.5">
            {pending.map((item) => (
              <div
                key={item.id}
                className={cn(
                  "rounded-xl border p-3",
                  item.needsClarification ? "border-destructive/30 bg-destructive/5" : "border-border"
                )}
              >
                {editingId === item.id ? (
                  <ItemEditor item={item} onSave={(patch) => handleSaveEdit(item.id, patch)} onCancel={() => setEditingId(null)} />
                ) : (
                  <>
                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                        <DynamicIcon name={TYPE_ICON[item.type] ?? "Sparkles"} className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{itemTitle(item)}</p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                          <Badge variant="secondary" className="text-[10px]">
                            {TYPE_LABEL[item.type] ?? item.type}
                          </Badge>
                          {item.time && <span>{item.time}</span>}
                          {itemDetail(item) && <span className="font-medium text-foreground">{itemDetail(item)}</span>}
                          {item.confidence < 0.6 && <span className="italic">low confidence</span>}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setEditingId(item.id)}
                          className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
                          aria-label={`Edit ${itemTitle(item)}`}
                        >
                          <DynamicIcon name="Pencil" className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemove(item.id)}
                          className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
                          aria-label={`Remove ${itemTitle(item)}`}
                        >
                          <DynamicIcon name="X" className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {item.needsClarification && item.clarificationOptions && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-destructive/20 pt-2.5">
                        <span className="w-full text-xs text-muted-foreground">&ldquo;{item.sourceText}&rdquo; — what does this mean?</span>
                        {item.clarificationOptions.map((opt) => (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() => handleClarify(item.id, opt)}
                            className="rounded-full border border-border px-2.5 py-1 text-xs font-medium hover:bg-muted"
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    )}

                    {errors[item.id] && <p className="mt-2 text-xs text-destructive">{errors[item.id]}</p>}
                  </>
                )}
              </div>
            ))}
          </div>
        )}

        {pending.length > 0 && (
          <Button className="w-full" onClick={handleConfirmAll} disabled={confirmItems.isPending || readyToConfirm.length === 0}>
            {confirmItems.isPending ? "Confirming..." : `Confirm All (${readyToConfirm.length})`}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

function ItemEditor({
  item,
  onSave,
  onCancel,
}: {
  item: CaptureItem;
  onSave: (patch: Record<string, unknown>) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(item.type === "NOTE" ? (item.content ?? "") : (item.title ?? ""));
  const [amount, setAmount] = useState(
    item.amount != null ? String(item.amount) : item.quantity != null ? String(item.quantity) : item.value != null ? String(item.value) : ""
  );
  const [time, setTime] = useState(item.time ?? "");
  const hasAmountField = item.amount != null || item.quantity != null || item.value != null;
  const hasTimeField = item.time !== undefined;

  function handleSave() {
    const patch: Record<string, unknown> = {};
    if (item.type === "NOTE") patch.content = title;
    else patch.title = title;
    if (hasAmountField) {
      const num = Number(amount);
      if (item.amount != null) patch.amount = num || undefined;
      else if (item.quantity != null) patch.quantity = num || undefined;
      else patch.value = num || 0;
    }
    if (hasTimeField) patch.time = time || null;
    onSave(patch);
  }

  return (
    <div className="space-y-2">
      <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" autoFocus />
      {hasAmountField && (
        <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount / quantity" />
      )}
      {hasTimeField && <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />}
      <div className="flex gap-2">
        <Button size="sm" onClick={handleSave}>
          Save
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
