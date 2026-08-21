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
import { NOTE_CATEGORIES, type NoteInput } from "@/lib/validations/notes";
import { useCreateNote, useUpdateNote, type Note } from "@/hooks/use-notes";

interface FormState {
  title: string;
  content: string;
  category: string;
}

const DEFAULT_STATE: FormState = { title: "", content: "", category: "Journal" };

function noteToForm(note: Note): FormState {
  return { title: note.title ?? "", content: note.content, category: note.category };
}

export function NoteFormDialog({
  open,
  onOpenChange,
  note,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  note?: Note | null;
}) {
  const [form, setForm] = useState<FormState>(DEFAULT_STATE);
  const createNote = useCreateNote();
  const updateNote = useUpdateNote();
  const saving = createNote.isPending || updateNote.isPending;

  // Adjust state during render on open/note change — see habit-form-dialog.tsx for the same pattern.
  const key = `${open}:${note?.id ?? ""}`;
  const [prevKey, setPrevKey] = useState(key);
  if (key !== prevKey) {
    setPrevKey(key);
    if (open) setForm(note ? noteToForm(note) : DEFAULT_STATE);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (form.content.trim().length < 1) {
      toast.error("Write something first.");
      return;
    }

    const payload = {
      title: form.title.trim() || undefined,
      content: form.content.trim(),
      category: form.category,
    } as unknown as Partial<NoteInput>;

    try {
      if (note) {
        await updateNote.mutateAsync({ id: note.id, data: payload });
        toast.success("Note updated");
      } else {
        await createNote.mutateAsync(payload);
        toast.success("Note saved");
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
          <DialogTitle>{note ? "Edit note" : "New note"}</DialogTitle>
          <DialogDescription>{note ? "Update this note." : "Jot down a thought, reflection, or idea."}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="note-title">Title (optional)</Label>
            <Input
              id="note-title"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="Give this note a title"
            />
          </div>

          <div className="space-y-2">
            <Label>Category</Label>
            <Select value={form.category} onValueChange={(v) => v && setForm((f) => ({ ...f, category: v }))}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {NOTE_CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="note-content">Note</Label>
            <Textarea
              id="note-content"
              value={form.content}
              onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
              rows={6}
              maxLength={5000}
              autoFocus
              placeholder="What's on your mind?"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : note ? "Save changes" : "Save note"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
