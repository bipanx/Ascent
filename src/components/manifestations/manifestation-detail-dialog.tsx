"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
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
import { ManifestationFormDialog } from "./manifestation-form-dialog";
import { paletteForId } from "@/lib/manifestations/palette";
import { cn } from "@/lib/utils";
import {
  useDeleteManifestation,
  usePauseManifestation,
  useToggleFavoriteManifestation,
  type Manifestation,
} from "@/hooks/use-manifestations";

const dateFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });
const FREQUENCY_LABELS: Record<string, string> = { DAILY: "Daily", WEEKLY: "Weekly", OCCASIONAL: "Occasionally", NEVER: "Never" };
const STATUS_LABELS: Record<string, string> = { ACTIVE: "Active", PAUSED: "Paused", ARCHIVED: "Archived" };

/** The card's "tap to expand" destination (spec §16) — same statement, just room for every field plus the full action set. */
export function ManifestationDetailDialog({
  manifestation,
  open,
  onOpenChange,
}: {
  manifestation: Manifestation | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const toggleFavorite = useToggleFavoriteManifestation();
  const pause = usePauseManifestation();
  const del = useDeleteManifestation();

  if (!manifestation) return null;
  const palette = paletteForId(manifestation.id);

  async function handleDelete() {
    try {
      await del.mutateAsync(manifestation!.id);
      toast.success("Manifestation deleted");
      setConfirmDelete(false);
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  async function handlePause() {
    try {
      const result = await pause.mutateAsync(manifestation!.id);
      toast.success(result.manifestation.status === "PAUSED" ? "Paused" : "Resumed");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  async function handleFavorite() {
    try {
      await toggleFavorite.mutateAsync(manifestation!.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="sr-only">Manifestation</DialogTitle>
          </DialogHeader>

          <div className={cn("flex flex-col items-center gap-4 rounded-2xl p-6 text-center ring-1", palette.card, palette.ring)}>
            <DynamicIcon name="Sparkles" className={cn("h-6 w-6", palette.accent)} />
            <p className="font-heading text-xl leading-snug font-semibold text-foreground sm:text-2xl">
              &ldquo;{manifestation.content}&rdquo;
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <DetailRow label="Category" value={manifestation.category} />
            <DetailRow label="Frequency" value={FREQUENCY_LABELS[manifestation.frequency] ?? manifestation.frequency} />
            <DetailRow label="Status" value={STATUS_LABELS[manifestation.status] ?? manifestation.status} />
            <DetailRow label="Created" value={dateFormatter.format(new Date(manifestation.createdAt))} />
          </div>

          <DialogFooter className="flex-row flex-wrap justify-center gap-2 sm:justify-center">
            <Button variant="outline" size="sm" onClick={handleFavorite} disabled={toggleFavorite.isPending}>
              <DynamicIcon name="Heart" className={cn("h-4 w-4", manifestation.isFavorite && "fill-current text-destructive")} />
              {manifestation.isFavorite ? "Favorited" : "Favorite"}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
              <DynamicIcon name="Pencil" className="h-4 w-4" /> Edit
            </Button>
            {manifestation.status !== "ARCHIVED" && (
              <Button variant="outline" size="sm" onClick={handlePause} disabled={pause.isPending}>
                <DynamicIcon name={manifestation.status === "PAUSED" ? "Play" : "Pause"} className="h-4 w-4" />
                {manifestation.status === "PAUSED" ? "Resume" : "Pause"}
              </Button>
            )}
            <Button variant="destructive" size="sm" onClick={() => setConfirmDelete(true)}>
              <DynamicIcon name="Trash2" className="h-4 w-4" /> Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ManifestationFormDialog open={editOpen} onOpenChange={setEditOpen} manifestation={manifestation} />

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this manifestation?</AlertDialogTitle>
            <AlertDialogDescription>This can&apos;t be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-muted/50 px-3 py-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-medium">{value}</p>
    </div>
  );
}
