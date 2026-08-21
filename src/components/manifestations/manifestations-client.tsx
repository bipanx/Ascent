"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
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
import { ManifestationCarousel } from "./manifestation-carousel";
import { ManifestationFormDialog } from "./manifestation-form-dialog";
import { ManifestationDetailDialog } from "./manifestation-detail-dialog";
import { cn } from "@/lib/utils";
import {
  useManifestations,
  useDeleteManifestation,
  usePauseManifestation,
  useToggleFavoriteManifestation,
  useUpdateManifestation,
  useRandomManifestation,
  type Manifestation,
} from "@/hooks/use-manifestations";

const FILTERS = [
  { value: "All", label: "All" },
  { value: "ACTIVE", label: "Active" },
  { value: "PAUSED", label: "Paused" },
  { value: "ARCHIVED", label: "Archived" },
];

const INTRO_DISMISSED_KEY = "ascent:manifestations-intro-dismissed";

export function ManifestationsClient() {
  const { data, isLoading } = useManifestations();
  const [filter, setFilter] = useState("ACTIVE");
  const [index, setIndex] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [detail, setDetail] = useState<Manifestation | null>(null);
  const [introDismissed, setIntroDismissed] = useState(true);

  const toggleFavorite = useToggleFavoriteManifestation();
  const pause = usePauseManifestation();
  const update = useUpdateManifestation();
  const del = useDeleteManifestation();
  const random = useRandomManifestation();
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    // One-time hydration-safe read of a persisted UI preference — see
    // src/components/layout/app-shell.tsx for the same pattern.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIntroDismissed(localStorage.getItem(INTRO_DISMISSED_KEY) === "1");
  }, []);

  const all = useMemo(() => data?.manifestations ?? [], [data]);
  const counts = useMemo(
    () => ({
      All: all.length,
      ACTIVE: all.filter((m) => m.status === "ACTIVE").length,
      PAUSED: all.filter((m) => m.status === "PAUSED").length,
      ARCHIVED: all.filter((m) => m.status === "ARCHIVED").length,
    }),
    [all]
  );
  const filtered = useMemo(() => (filter === "All" ? all : all.filter((m) => m.status === filter)), [all, filter]);

  // Reset to the first card whenever the filter changes, without an effect
  // (same "adjust during render" pattern as the form dialogs in this app).
  const [prevFilter, setPrevFilter] = useState(filter);
  if (filter !== prevFilter) {
    setPrevFilter(filter);
    setIndex(0);
  }
  const safeIndex = filtered.length ? Math.min(index, filtered.length - 1) : 0;
  const active = filtered[safeIndex] ?? null;

  function dismissIntro() {
    localStorage.setItem(INTRO_DISMISSED_KEY, "1");
    setIntroDismissed(true);
  }

  async function handleFavorite() {
    if (!active) return;
    try {
      await toggleFavorite.mutateAsync(active.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  async function handlePause() {
    if (!active) return;
    try {
      const result = await pause.mutateAsync(active.id);
      toast.success(result.manifestation.status === "PAUSED" ? "Paused" : "Resumed");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  async function handleArchiveOrRestore() {
    if (!active) return;
    try {
      const nextStatus = active.status === "ARCHIVED" ? "ACTIVE" : "ARCHIVED";
      await update.mutateAsync({ id: active.id, data: { status: nextStatus } });
      toast.success(nextStatus === "ARCHIVED" ? "Archived" : "Restored");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  async function handleDelete() {
    if (!active) return;
    try {
      await del.mutateAsync(active.id);
      toast.success("Manifestation deleted");
      setConfirmDelete(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  async function handleRandom() {
    try {
      const result = await random.mutateAsync();
      if (!result.manifestation) {
        toast.message("No active manifestations to show yet.");
        return;
      }
      const target = result.manifestation;
      // Jump to it if it's in the current filter's list; otherwise switch to Active, where it always lives.
      const inCurrent = filtered.findIndex((m) => m.id === target.id);
      if (inCurrent >= 0) {
        setIndex(inCurrent);
      } else {
        setFilter("ACTIVE");
        setPrevFilter("ACTIVE");
        const i = all.filter((m) => m.status === "ACTIVE").findIndex((m) => m.id === target.id);
        setIndex(Math.max(0, i));
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-6">
      <PageHeader
        title="Manifestations"
        description="Positive reminders for the person you're becoming."
        action={
          <Button onClick={() => setCreateOpen(true)}>
            <DynamicIcon name="Plus" className="h-4 w-4" /> New manifestation
          </Button>
        }
      />

      {!introDismissed && all.length > 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-border bg-muted/40 p-4">
          <DynamicIcon name="Sparkles" className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <p className="flex-1 text-sm text-muted-foreground">
            Manifestations are personal reminders of the mindset and direction you want to reinforce.
          </p>
          <button type="button" onClick={dismissIntro} className="text-muted-foreground hover:text-foreground" aria-label="Dismiss">
            <DynamicIcon name="X" className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setFilter(f.value)}
            className={cn(
              "rounded-full px-3 py-1.5 text-sm font-medium transition-colors",
              filter === f.value ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"
            )}
          >
            {f.label} <span className="opacity-70">({counts[f.value as keyof typeof counts]})</span>
          </button>
        ))}
      </div>

      {isLoading ? (
        <Skeleton className="h-[420px] rounded-[28px]" />
      ) : all.length === 0 ? (
        <EmptyState
          icon="Sparkles"
          title="Your first reminder starts here."
          description="Write something you want your future self to remember."
          action={
            <Button onClick={() => setCreateOpen(true)} className="mt-2">
              <DynamicIcon name="Plus" className="h-4 w-4" /> Create manifestation
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState icon="Sparkles" title={`No ${filter.toLowerCase()} manifestations.`} />
      ) : (
        <>
          <ManifestationCarousel items={filtered} index={safeIndex} onIndexChange={setIndex} onOpenDetail={setDetail} />

          <div className="flex items-center justify-center gap-2">
            <Button variant="outline" size="sm" onClick={handleFavorite} disabled={!active || toggleFavorite.isPending}>
              <DynamicIcon
                name="Heart"
                className={cn("h-4 w-4", active?.isFavorite && "fill-current text-destructive")}
              />
              {active?.isFavorite ? "Favorited" : "Favorite"}
            </Button>
            <Button variant="outline" size="sm" onClick={handleRandom} disabled={random.isPending}>
              <DynamicIcon name="Shuffle" className="h-4 w-4" /> Show random
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger
                disabled={!active}
                className="inline-flex h-7 items-center gap-1 rounded-lg border border-border bg-background px-2.5 text-[0.8rem] font-medium hover:bg-muted disabled:pointer-events-none disabled:opacity-50"
              >
                <DynamicIcon name="EllipsisVertical" className="h-3.5 w-3.5" /> More
              </DropdownMenuTrigger>
              <DropdownMenuContent align="center">
                <DropdownMenuItem onClick={() => setEditOpen(true)}>
                  <DynamicIcon name="Pencil" className="h-4 w-4" /> Edit
                </DropdownMenuItem>
                {active?.status !== "ARCHIVED" && (
                  <DropdownMenuItem onClick={handlePause}>
                    <DynamicIcon name={active?.status === "PAUSED" ? "Play" : "Pause"} className="h-4 w-4" />
                    {active?.status === "PAUSED" ? "Resume" : "Pause"}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={handleArchiveOrRestore}>
                  <DynamicIcon name={active?.status === "ARCHIVED" ? "ArchiveRestore" : "Archive"} className="h-4 w-4" />
                  {active?.status === "ARCHIVED" ? "Restore" : "Archive"}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={() => setConfirmDelete(true)}>
                  <DynamicIcon name="Trash2" className="h-4 w-4" /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </>
      )}

      <ManifestationFormDialog open={createOpen} onOpenChange={setCreateOpen} />
      {active && <ManifestationFormDialog open={editOpen} onOpenChange={setEditOpen} manifestation={active} />}
      <ManifestationDetailDialog manifestation={detail} open={detail !== null} onOpenChange={(open) => !open && setDetail(null)} />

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
    </div>
  );
}
