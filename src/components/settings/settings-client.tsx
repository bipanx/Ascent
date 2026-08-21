"use client";

import { useTheme } from "next-themes";
import { signOut } from "next-auth/react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DynamicIcon } from "@/components/dynamic-icon";
import {
  useMyProfileSettings,
  useNotificationPreferences,
  useUpdateNotificationPreferences,
} from "@/hooks/use-settings";
import { useUpdateMyProfile } from "@/hooks/use-profile";

const THEME_OPTIONS = [
  { value: "light", label: "Light", icon: "Sun" },
  { value: "dark", label: "Dark", icon: "Moon" },
  { value: "system", label: "System", icon: "Monitor" },
];

const NOTIFICATION_TOGGLES: { key: keyof NonNullable<ReturnType<typeof useNotificationPreferences>["data"]>["preferences"]; label: string; description: string }[] = [
  { key: "habitReminders", label: "Habit reminders", description: "Nudges around your habit reminder times." },
  { key: "streakReminders", label: "Streak reminders", description: "Heads up before a streak is at risk." },
  { key: "challengeReminders", label: "Challenge reminders", description: "Updates on challenges you've joined." },
  { key: "courseReminders", label: "Course reminders", description: "Nudges to continue a course you started." },
  { key: "aiMotivation", label: "AI motivation", description: "Occasional messages from your growth coach." },
  { key: "communityInteraction", label: "Community interaction", description: "Comments and support on your posts." },
  { key: "achievementAlerts", label: "Achievements", description: "Badge unlocks and level-ups." },
  { key: "weeklyReview", label: "Weekly review", description: "Your automated weekly summary is ready." },
  { key: "budgetAlerts", label: "Budget alerts", description: "Heads up as you approach or pass a budget." },
  { key: "savingsMilestones", label: "Savings milestones", description: "Progress updates on your savings goals." },
];

export function SettingsClient() {
  const { theme, setTheme } = useTheme();
  const { data: profileData, isLoading: profileLoading } = useMyProfileSettings();
  const { data: prefsData, isLoading: prefsLoading } = useNotificationPreferences();
  const updateProfile = useUpdateMyProfile();
  const updatePrefs = useUpdateNotificationPreferences();

  async function togglePrivacy(key: "isPublic" | "publicHabits" | "publicAchievements" | "aiDataUsageConsent", value: boolean) {
    try {
      await updateProfile.mutateAsync({ [key]: value });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  async function toggleNotification(key: string, value: boolean) {
    try {
      await updatePrefs.mutateAsync({ [key]: value });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4 md:p-6">
      <PageHeader title="Settings" description="Appearance, privacy, and notification preferences." />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Appearance</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            {THEME_OPTIONS.map((opt) => (
              <Button
                key={opt.value}
                variant={theme === opt.value ? "default" : "outline"}
                size="sm"
                onClick={() => setTheme(opt.value)}
              >
                <DynamicIcon name={opt.icon} className="h-4 w-4" /> {opt.label}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Privacy</CardTitle>
          <CardDescription>Control what other members can see (spec §32).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {profileLoading || !profileData ? (
            <Skeleton className="h-24" />
          ) : (
            <>
              <ToggleRow
                label="Public profile"
                description="Allow others to view your profile page."
                checked={profileData.profile.isPublic}
                onChange={(v) => togglePrivacy("isPublic", v)}
              />
              <ToggleRow
                label="Public habits"
                description="Show your active habits on your public profile."
                checked={profileData.profile.publicHabits}
                onChange={(v) => togglePrivacy("publicHabits", v)}
              />
              <ToggleRow
                label="Public achievements"
                description="Show your badges, streak, and completed challenges."
                checked={profileData.profile.publicAchievements}
                onChange={(v) => togglePrivacy("publicAchievements", v)}
              />
              <ToggleRow
                label="AI data usage"
                description="Let your AI coach use your habit data to personalize responses."
                checked={profileData.profile.aiDataUsageConsent}
                onChange={(v) => togglePrivacy("aiDataUsageConsent", v)}
              />
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Notifications</CardTitle>
          <CardDescription>Choose what you want to hear about.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {prefsLoading || !prefsData ? (
            <Skeleton className="h-64" />
          ) : (
            NOTIFICATION_TOGGLES.map((t) => (
              <ToggleRow
                key={t.key}
                label={t.label}
                description={t.description}
                checked={Boolean(prefsData.preferences[t.key])}
                onChange={(v) => toggleNotification(t.key, v)}
              />
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Account</CardTitle>
        </CardHeader>
        <CardContent>
          <Button variant="destructive" onClick={() => signOut({ callbackUrl: "/" })}>
            <DynamicIcon name="LogOut" className="h-4 w-4" /> Sign out
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <Label className="text-sm font-medium">{label}</Label>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
