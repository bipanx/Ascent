export const APP_NAME = "Ascent";
export const APP_TAGLINE = "Become 1% better every day.";

export interface NavItem {
  href: string;
  label: string;
  icon: string; // lucide-react icon name, resolved via <DynamicIcon />
  /** Sub-items rendered as a collapsible group in the desktop sidebar (spec P4 §2) — e.g. Notes → Notes/Manifestations. */
  children?: NavItem[];
  /** Desktop-sidebar-only — excluded from MOBILE_MORE_ITEMS's derived list below. */
  hideOnMobile?: boolean;
}

/** Full primary navigation — desktop sidebar (spec §5, P4 §2). */
// Route stays "/dashboard" (many internal links point at it already) —
// only the user-facing label changes to "Today" for the unified Today
// page (spec §27/§45). Renaming the URL itself is a separate, riskier
// change with no product-visible benefit, so it's deliberately out of scope here.
export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Today", icon: "LayoutDashboard" },
  { href: "/habits", label: "Habits", icon: "ListChecks" },
  { href: "/fitness", label: "Fitness", icon: "Dumbbell", hideOnMobile: true },
  { href: "/tasks", label: "Tasks", icon: "SquareCheck" },
  { href: "/money", label: "Money", icon: "Wallet" },
  {
    href: "/notes",
    label: "Notes",
    icon: "NotebookText",
    children: [
      { href: "/notes", label: "Notes", icon: "NotebookPen" },
      { href: "/manifestations", label: "Manifestations", icon: "Sparkles" },
    ],
  },
  { href: "/challenges", label: "Challenges", icon: "Swords" },
  { href: "/community", label: "Community", icon: "Users" },
  { href: "/courses", label: "Courses", icon: "GraduationCap" },
  { href: "/coach", label: "Coach", icon: "Sparkles" },
  { href: "/progress", label: "Progress", icon: "ChartLine" },
  { href: "/rewards", label: "Rewards", icon: "Trophy" },
  { href: "/notifications", label: "Notifications", icon: "Bell" },
  { href: "/profile", label: "Profile", icon: "CircleUserRound" },
  { href: "/settings", label: "Settings", icon: "Settings" },
];

/** The subset shown in the mobile bottom nav — everything else lives behind "More" (spec §26). */
export const MOBILE_NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Today", icon: "LayoutDashboard" },
  { href: "/habits", label: "Habits", icon: "ListChecks" },
  { href: "/coach", label: "Coach", icon: "Sparkles" },
  { href: "/community", label: "Community", icon: "Users" },
];

// Flattens Notes' children into the "More" grid — that plain icon-tile grid
// (bottom-nav.tsx) has no room for nesting, so Notes and Manifestations
// just show up as two of its tiles instead of one collapsible group.
// hideOnMobile items (e.g. Fitness) are dropped entirely, not just moved —
// they're desktop-sidebar-only by design, not merely off the primary row.
export const MOBILE_MORE_ITEMS: NavItem[] = NAV_ITEMS.filter((item) => !item.hideOnMobile)
  .flatMap((item) => item.children ?? [item])
  .filter((item) => !MOBILE_NAV_ITEMS.some((m) => m.href === item.href));

export const CATEGORY_COLORS: Record<string, string> = {
  Health: "#10B981",
  Fitness: "#F97316",
  Learning: "#3B82F6",
  Productivity: "#6366F1",
  Finance: "#059669",
  Relationships: "#EC4899",
  Mindfulness: "#8B5CF6",
  "Personal Growth": "#0EA5E9",
  Custom: "#64748B",
};

export const DIFFICULTY_LABELS: Record<string, string> = {
  EASY: "Easy",
  MEDIUM: "Medium",
  HARD: "Hard",
};

export const FREQUENCY_LABELS: Record<string, string> = {
  DAILY: "Daily",
  WEEKDAYS: "Weekdays",
  SPECIFIC_DAYS: "Specific days",
  WEEKLY: "Weekly",
  CUSTOM: "Custom",
};

export const TASK_PRIORITY_LABELS: Record<string, string> = {
  MUST_DO: "Must do",
  SHOULD_DO: "Should do",
  COULD_DO: "Could do",
};

/** Sort rank for priority (spec §16 — MUST_DO first). Lower sorts first. */
export const TASK_PRIORITY_ORDER: Record<string, number> = {
  MUST_DO: 0,
  SHOULD_DO: 1,
  COULD_DO: 2,
};

export const TASK_STATUS_LABELS: Record<string, string> = {
  TODO: "To do",
  IN_PROGRESS: "In progress",
  DONE: "Done",
  SKIPPED: "Skipped",
  CANCELLED: "Cancelled",
};

export const POST_TYPE_LABELS: Record<string, { label: string; icon: string }> = {
  ACHIEVEMENT: { label: "Achievement", icon: "Trophy" },
  PROGRESS: { label: "Progress", icon: "TrendingUp" },
  STRUGGLE: { label: "Struggle", icon: "HeartHandshake" },
  QUESTION: { label: "Question", icon: "CircleQuestionMark" },
};
