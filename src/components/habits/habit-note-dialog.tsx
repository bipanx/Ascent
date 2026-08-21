"use client";

import { useEffect, useState } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { useUpdateCompletionNote } from "@/hooks/use-habit-completions";

/** Add/edit the reflection note on one day's completion — reused for the Notes panel's "+ Add note" and each note's "Edit". */
export function HabitNoteDialog({
  habitId,
  open,
  onOpenChange,
  completionId,
  dateLabel,
  initialNote,
}: {
  habitId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  completionId: string | null;
  dateLabel: string;
  initialNote: string;
}) {
  const [note, setNote] = useState(initialNote);
  const updateNote = useUpdateCompletionNote(habitId);

  useEffect(() => {
    if (open) setNote(initialNote);
  }, [open, initialNote]);

  async function handleSave() {
    if (!completionId) return;
    try {
      await updateNote.mutateAsync({ completionId, note: note.trim() || null });
      toast.success("Note saved");
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save this note.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{initialNote ? "Edit note" : "Add note"}</DialogTitle>
          <DialogDescription>{dateLabel}</DialogDescription>
        </DialogHeader>
        <Textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={500}
          rows={4}
          autoFocus
          placeholder="How did it go?"
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={updateNote.isPending}>
            Save note
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
