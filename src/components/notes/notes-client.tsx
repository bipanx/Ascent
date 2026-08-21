"use client";

import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { DynamicIcon } from "@/components/dynamic-icon";
import { NoteFormDialog } from "./note-form-dialog";
import { ManifestationFormDialog } from "@/components/manifestations/manifestation-form-dialog";
import { cn } from "@/lib/utils";
import { useNotes, useDeleteNote, useSuggestManifestationFromNote, type Note } from "@/hooks/use-notes";

const FILTERS = ["All", "Journal", "Reflection", "Ideas"];

const dateFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

export function NotesClient() {
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const { data, isLoading } = useNotes(category, search);

  const [formOpen, setFormOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Note | null>(null);
  const [manifestOpen, setManifestOpen] = useState(false);
  const [manifestSuggestion, setManifestSuggestion] = useState("");

  const del = useDeleteNote();
  const suggest = useSuggestManifestationFromNote();

  function openCreate() {
    setEditingNote(null);
    setFormOpen(true);
  }

  function openEdit(note: Note) {
    setEditingNote(note);
    setFormOpen(true);
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await del.mutateAsync(deleteTarget.id);
      toast.success("Note deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setDeleteTarget(null);
    }
  }

  async function handleTurnIntoManifestation(note: Note) {
    try {
      const result = await suggest.mutateAsync(note.id);
      setManifestSuggestion(result.suggestion);
      setManifestOpen(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  const notes = data?.notes ?? [];

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-6">
      <PageHeader
        title="Notes"
        description="A private place to reflect."
        action={
          <Button onClick={openCreate}>
            <DynamicIcon name="Plus" className="h-4 w-4" /> New note
          </Button>
        }
      />

      <div className="relative">
        <DynamicIcon name="Search" className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search notes..."
          className="pl-9"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setCategory(f)}
            className={cn(
              "rounded-full px-3 py-1.5 text-sm font-medium transition-colors",
              category === f ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"
            )}
          >
            {f}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      ) : notes.length === 0 ? (
        <EmptyState
          icon="NotebookText"
          title={search || category !== "All" ? "No notes match." : "Nothing here yet."}
          description={search || category !== "All" ? undefined : "Write down a thought, reflection, or idea."}
          action={
            !search && category === "All" ? (
              <Button onClick={openCreate} className="mt-2">
                Write your first note
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {notes.map((note) => (
            <div key={note.id} className="flex flex-col gap-2 rounded-xl border border-border p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  {note.title && <p className="truncate text-sm font-medium">{note.title}</p>}
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                    {note.category}
                  </span>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted">
                    <DynamicIcon name="EllipsisVertical" className="h-4 w-4" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => handleTurnIntoManifestation(note)}>
                      <DynamicIcon name="Sparkles" className="h-4 w-4" /> Turn into manifestation
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => openEdit(note)}>
                      <DynamicIcon name="Pencil" className="h-4 w-4" /> Edit
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onClick={() => setDeleteTarget(note)}>
                      <DynamicIcon name="Trash2" className="h-4 w-4" /> Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              <p className="line-clamp-4 flex-1 text-sm whitespace-pre-wrap text-muted-foreground">{note.content}</p>
              <p className="text-xs text-muted-foreground/70">{dateFormatter.format(new Date(note.updatedAt))}</p>
            </div>
          ))}
        </div>
      )}

      <NoteFormDialog open={formOpen} onOpenChange={setFormOpen} note={editingNote} />
      <ManifestationFormDialog open={manifestOpen} onOpenChange={setManifestOpen} initialContent={manifestSuggestion} />

      <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this note?</AlertDialogTitle>
            <AlertDialogDescription>This can&apos;t be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
