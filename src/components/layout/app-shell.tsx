"use client";

import { useEffect, useState } from "react";
import type { Session } from "next-auth";
import { Sidebar } from "./sidebar";
import { BottomNav } from "./bottom-nav";
import { Topbar } from "./topbar";
import { CelebrationOverlay } from "@/components/gamification/celebration-overlay";
import { AIBubble } from "@/components/coach/ai-bubble";

const COLLAPSE_KEY = "ascent:sidebar-collapsed";

export function AppShell({ session, children }: { session: Session; children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    // One-time hydration-safe read of a persisted UI preference: must stay
    // an effect (localStorage doesn't exist during SSR/the hydration
    // render), so the post-mount setState here is intentional.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
  }, []);

  function toggle() {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
      return next;
    });
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar collapsed={collapsed} onToggle={toggle} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar session={session} />
        <main className="flex-1 pb-20 md:pb-0">{children}</main>
      </div>
      <BottomNav />
      <CelebrationOverlay />
      <AIBubble />
    </div>
  );
}
