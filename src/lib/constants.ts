export const APP_NAME = "Ascent";
export const APP_TAGLINE = "Become 1% better every day.";

export interface NavItem {
  href: string;
  label: string;
  icon: string; // lucide-react icon name, resolved via <DynamicIcon />
}

/** Full primary navigation — desktop sidebar (spec §5). */
export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "LayoutDashboard" },
  { href: "/habits", label: "Habits", icon: "ListChecks" },
  { href: "/challenges", label: "Challenges", icon: "Swords" },
  { href: "/community", label: "Community", icon: "Users" },
  { href: "/courses", label: "Courses", icon: "GraduationCap" },
  { href: "/coach", label: "AI Coach", icon: "Sparkles" },
  { href: "/progress", label: "Progress", icon: "LineChart" },
  { href: "/rewards", label: "Rewards", icon: "Trophy" },
  { href: "/notifications", label: "Notifications", icon: "Bell" },
  { href: "/profile", label: "Profile", icon: "CircleUserRound" },
  { href: "/settings", label: "Settings", icon: "Settings" },
];

/** The subset shown in the mobile bottom nav — everything else lives behind "More" (spec §26). */
export const MOBILE_NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: "LayoutDashboard" },
  { href: "/habits", label: "Habits", icon: "ListChecks" },
  { href: "/coach", label: "Coach", icon: "Sparkles" },
  { href: "/community", label: "Community", icon: "Users" },
];

export const MOBILE_MORE_ITEMS: NavItem[] = NAV_ITEMS.filter(
  (item) => !MOBILE_NAV_ITEMS.some((m) => m.href === item.href)
);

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

export const POST_TYPE_LABELS: Record<string, { label: string; icon: string }> = {
  ACHIEVEMENT: { label: "Achievement", icon: "Trophy" },
  PROGRESS: { label: "Progress", icon: "TrendingUp" },
  STRUGGLE: { label: "Struggle", icon: "HeartHandshake" },
  QUESTION: { label: "Question", icon: "CircleHelp" },
};
