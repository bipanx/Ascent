"use client";

import { useRef, useState } from "react";
import { DynamicIcon } from "@/components/dynamic-icon";
import { ManifestationCard } from "./manifestation-card";
import { cn } from "@/lib/utils";
import type { Manifestation } from "@/hooks/use-manifestations";

const DRAG_MOVE_THRESHOLD = 6; // px of movement before a pointerup no longer counts as a "tap"
const STEP_PERCENT = 58; // how far apart neighboring cards sit, as % of the container width

/**
 * The core "swipe through your reminders" interaction (spec §4-5/§18).
 * Pointer Events unify mouse-drag and touch-swipe in one code path — the
 * card tracks the pointer 1:1 while dragging, then either springs to the
 * next/previous card or snaps back to center, using a CSS transition
 * (no animation library — spec §32) rather than changing index instantly.
 */
export function ManifestationCarousel({
  items,
  index,
  onIndexChange,
  onOpenDetail,
}: {
  items: Manifestation[];
  index: number;
  onIndexChange: (index: number) => void;
  onOpenDetail: (manifestation: Manifestation) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const startXRef = useRef(0);
  const movedRef = useRef(false);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);

  const clamp = (i: number) => Math.min(Math.max(i, 0), items.length - 1);
  const goTo = (i: number) => onIndexChange(clamp(i));

  function handlePointerDown(e: React.PointerEvent) {
    if (items.length <= 1) return;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    startXRef.current = e.clientX;
    movedRef.current = false;
    setDragging(true);
  }

  function handlePointerMove(e: React.PointerEvent) {
    if (!dragging) return;
    const dx = e.clientX - startXRef.current;
    if (Math.abs(dx) > DRAG_MOVE_THRESHOLD) movedRef.current = true;
    setDragX(dx);
  }

  function endDrag() {
    if (!dragging) return;
    const width = containerRef.current?.offsetWidth || 320;
    const threshold = Math.min(90, width * 0.16);
    if (dragX <= -threshold) goTo(index + 1);
    else if (dragX >= threshold) goTo(index - 1);
    setDragging(false);
    setDragX(0);
  }

  // Swallow the synthetic click a drag/swipe leaves behind so it doesn't also open the detail view.
  function handleClickCapture(e: React.MouseEvent) {
    if (movedRef.current) {
      e.preventDefault();
      e.stopPropagation();
      movedRef.current = false;
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      goTo(index - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      goTo(index + 1);
    } else if (e.key === "Enter" && items[index]) {
      onOpenDetail(items[index]);
    }
  }

  const dragPercent = dragging ? (dragX / (containerRef.current?.offsetWidth || 1)) * 100 : 0;

  return (
    <div className="w-full">
      <div
        ref={containerRef}
        role="group"
        aria-roledescription="carousel"
        aria-label="Manifestations"
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClickCapture={handleClickCapture}
        onKeyDown={handleKeyDown}
        className="relative h-[380px] touch-pan-y overflow-hidden outline-none select-none sm:h-[420px]"
      >
        {items.map((m, i) => {
          const offset = i - index;
          if (Math.abs(offset) > 2) return null; // perf: never mount more than a 5-card window
          const isActive = offset === 0;
          const translate = offset * STEP_PERCENT + dragPercent;
          const scale = isActive ? 1 : 0.86;
          const opacity = Math.abs(offset) > 1 ? 0 : isActive ? 1 : 0.45;

          return (
            <button
              key={m.id}
              type="button"
              onClick={() => (isActive ? onOpenDetail(m) : goTo(i))}
              aria-hidden={!isActive}
              tabIndex={-1}
              style={{
                transform: `translate(-50%, -50%) translateX(${translate}%) scale(${scale})`,
                opacity,
                zIndex: isActive ? 10 : 5 - Math.abs(offset),
                transition: dragging ? "none" : "transform 380ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 250ms ease",
              }}
              className={cn(
                "absolute top-1/2 left-1/2 w-[84%] max-w-sm cursor-grab text-left active:cursor-grabbing sm:w-[380px]",
                !isActive && "cursor-pointer",
                Math.abs(offset) > 1 && "pointer-events-none"
              )}
            >
              <ManifestationCard manifestation={m} className="h-[380px] shadow-sm sm:h-[420px]" />
            </button>
          );
        })}

        {items.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => goTo(index - 1)}
              disabled={index === 0}
              aria-label="Previous manifestation"
              className="absolute top-1/2 left-1 z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-card text-foreground shadow-sm ring-1 ring-border disabled:opacity-30 sm:flex"
            >
              <DynamicIcon name="ChevronLeft" className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => goTo(index + 1)}
              disabled={index === items.length - 1}
              aria-label="Next manifestation"
              className="absolute top-1/2 right-1 z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-card text-foreground shadow-sm ring-1 ring-border disabled:opacity-30 sm:flex"
            >
              <DynamicIcon name="ChevronRight" className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      <PositionIndicator count={items.length} index={index} onSelect={goTo} />
    </div>
  );
}

function PositionIndicator({ count, index, onSelect }: { count: number; index: number; onSelect: (i: number) => void }) {
  if (count <= 1) return null;

  if (count > 8) {
    return (
      <p className="mt-3 text-center text-xs font-medium text-muted-foreground">
        {index + 1} / {count}
      </p>
    );
  }

  return (
    <div className="mt-3 flex items-center justify-center gap-1.5">
      {Array.from({ length: count }, (_, i) => (
        <button
          key={i}
          type="button"
          onClick={() => onSelect(i)}
          aria-label={`Go to manifestation ${i + 1}`}
          aria-current={i === index}
          className={cn("h-1.5 rounded-full transition-all", i === index ? "w-5 bg-primary" : "w-1.5 bg-border hover:bg-muted-foreground/40")}
        />
      ))}
    </div>
  );
}
