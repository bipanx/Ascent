"use client";

import { DynamicIcon } from "@/components/dynamic-icon";

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** The file (or recorded voice message) staged in the composer, before sending — with a remove button. */
export function AttachmentPreview({
  name,
  type,
  size,
  dataUrl,
  durationSeconds,
  onRemove,
}: {
  name: string;
  type: string;
  size: number;
  dataUrl: string;
  durationSeconds?: number;
  onRemove: () => void;
}) {
  const isImage = type.startsWith("image/");
  const isAudio = type.startsWith("audio/");

  return (
    <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/50 p-2 pr-3">
      {isImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- local data: URL, not a remote/optimizable image
        <img src={dataUrl} alt={name} className="h-10 w-10 shrink-0 rounded-lg object-cover" />
      ) : (
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <DynamicIcon name={isAudio ? "Mic" : "FileText"} className="h-5 w-5" />
        </div>
      )}

      {isAudio ? (
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium">{name}</p>
          <audio controls src={dataUrl} className="mt-1 h-8 w-full max-w-[220px]" />
        </div>
      ) : (
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium">{name}</p>
          <p className="text-[11px] text-muted-foreground">
            {durationSeconds !== undefined ? formatDuration(durationSeconds) : formatSize(size)}
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={onRemove}
        aria-label="Remove attachment"
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <DynamicIcon name="X" className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

/** An attachment already sent, rendered inside a chat bubble. */
export function AttachmentBubbleContent({
  name,
  type,
  size,
  url,
}: {
  name: string;
  type: string;
  size: number | null;
  url: string;
}) {
  const isImage = type.startsWith("image/");
  const isAudio = type.startsWith("audio/");

  if (isImage) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- local data: URL, not a remote/optimizable image
      <img src={url} alt={name} className="max-h-64 w-full rounded-xl object-cover" />
    );
  }

  if (isAudio) {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-background/60 p-2">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-background text-foreground/70">
          <DynamicIcon name="Mic" className="h-4 w-4" />
        </div>
        <audio controls src={url} className="h-8 min-w-0 flex-1" />
      </div>
    );
  }

  return (
    <a
      href={url}
      download={name}
      className="flex items-center gap-2 rounded-xl bg-background/60 p-2 pr-3 hover:bg-background/90"
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-background text-foreground/70">
        <DynamicIcon name="FileText" className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-medium">{name}</p>
        {size !== null && <p className="text-[10px] opacity-70">{formatSize(size)}</p>}
      </div>
      <DynamicIcon name="Download" className="h-3.5 w-3.5 shrink-0 opacity-70" />
    </a>
  );
}
