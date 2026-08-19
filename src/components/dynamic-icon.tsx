import { icons, type LucideProps, HelpCircle } from "lucide-react";

/**
 * Habits/badges/challenges store an icon as a plain string (e.g. "Flame",
 * "BookOpen") so it round-trips through the database and API cleanly.
 * This resolves that name to the actual lucide-react component, falling
 * back gracefully instead of crashing on an unrecognized name.
 */
export function DynamicIcon({ name, ...props }: { name: string } & LucideProps) {
  const Icon = icons[name as keyof typeof icons] ?? HelpCircle;
  return <Icon {...props} />;
}
