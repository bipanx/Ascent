"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DynamicIcon } from "@/components/dynamic-icon";
import { MANIFESTATION_CATEGORIES, MANIFESTATION_FREQUENCIES, type ManifestationInput } from "@/lib/validations/manifestations";
import { useCreateManifestation, useUpdateManifestation, type Manifestation } from "@/hooks/use-manifestations";

const FREQUENCY_LABELS: Record<string, string> = {
  DAILY: "Daily",
  WEEKLY: "Weekly",
  OCCASIONAL: "Occasionally",
  NEVER: "Never",
};

interface FormState {
  content: string;
  category: string;
  frequency: string;
  startDate: string;
  endDate: string;
}

const DEFAULT_STATE: FormState = { content: "", category: "Personal", frequency: "OCCASIONAL", startDate: "", endDate: "" };

function manifestationToForm(m: Manifestation): FormState {
  return {
    content: m.content,
    category: m.category,
    frequency: m.frequency,
    startDate: m.startDate.slice(0, 10),
    endDate: m.endDate ? m.endDate.slice(0, 10) : "",
  };
}

/**
 * Creation UX target: under 15 seconds (spec §15) — the statement is the
 * only required field, everything else defaults. Reused for plain "New
 * manifestation", editing an existing one, and the "Turn into
 * manifestation" flow from a note (`initialContent` prefills the
 * textarea; the user still has to review and press Save — spec §23/§24).
 */
export function ManifestationFormDialog({
  open,
  onOpenChange,
  manifestation,
  initialContent,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  manifestation?: Manifestation | null;
  initialContent?: string;
}) {
  const [form, setForm] = useState<FormState>(DEFAULT_STATE);
  const [showDates, setShowDates] = useState(false);
  const createManifestation = useCreateManifestation();
  const updateManifestation = useUpdateManifestation();
  const saving = createManifestation.isPending || updateManifestation.isPending;

  // Adjust state during render on open/manifestation change, rather than
  // in an effect — same pattern as habit-form-dialog.tsx/task-form-dialog.tsx.
  const key = `${open}:${manifestation?.id ?? ""}:${initialContent ?? ""}`;
  const [prevKey, setPrevKey] = useState(key);
  if (key !== prevKey) {
    setPrevKey(key);
    if (open) {
      setForm(manifestation ? manifestationToForm(manifestation) : { ...DEFAULT_STATE, content: initialContent ?? "" });
      setShowDates(!!manifestation?.endDate);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (form.content.trim().length < 3) {
      toast.error("Write a few words first.");
      return;
    }

    const payload = {
      content: form.content.trim(),
      category: form.category,
      frequency: form.frequency,
      startDate: form.startDate ? new Date(form.startDate) : undefined,
      endDate: form.endDate ? new Date(form.endDate) : null,
    } as unknown as Partial<ManifestationInput>;

    try {
      if (manifestation) {
        await updateManifestation.mutateAsync({ id: manifestation.id, data: payload });
        toast.success("Manifestation updated");
      } else {
        await createManifestation.mutateAsync(payload);
        toast.success("Manifestation saved");
      }
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{manifestation ? "Edit manifestation" : "New manifestation"}</DialogTitle>
          <DialogDescription>
            {manifestation ? "Update the wording or how often it's shown." : "What do you want to remind your future self of?"}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="manifestation-content" className="sr-only">
              Manifestation
            </Label>
            <Textarea
              id="manifestation-content"
              value={form.content}
              onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
              placeholder="I am..."
              rows={4}
              maxLength={300}
              autoFocus
              className="text-base"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={form.category} onValueChange={(v) => v && setForm((f) => ({ ...f, category: v }))}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MANIFESTATION_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Show me this</Label>
              <Select value={form.frequency} onValueChange={(v) => v && setForm((f) => ({ ...f, frequency: v }))}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MANIFESTATION_FREQUENCIES.map((f) => (
                    <SelectItem key={f} value={f}>
                      {FREQUENCY_LABELS[f]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {showDates ? (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="manifestation-start">Start date</Label>
                <Input
                  id="manifestation-start"
                  type="date"
                  value={form.startDate}
                  onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="manifestation-end">End date</Label>
                <Input
                  id="manifestation-end"
                  type="date"
                  value={form.endDate}
                  onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
                />
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowDates(true)}
              className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
            >
              <DynamicIcon name="Plus" className="h-3.5 w-3.5" /> Add start/end dates (optional)
            </button>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save manifestation"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
