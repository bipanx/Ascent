"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { DynamicIcon } from "@/components/dynamic-icon";
import { EmptyState } from "@/components/empty-state";
import { usePublicProfile, useUpdateMyProfile } from "@/hooks/use-profile";
import { useToggleFollow } from "@/hooks/use-community";

export function ProfileView({ username }: { username: string }) {
  const { data, isLoading } = usePublicProfile(username);
  const updateProfile = useUpdateMyProfile();
  const toggleFollow = useToggleFollow();
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");

  if (isLoading || !data) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 p-4 md:p-6">
        <Skeleton className="h-32" />
        <Skeleton className="h-48" />
      </div>
    );
  }

  const { profile } = data;

  function startEditing() {
    setDisplayName(profile.displayName);
    setBio(profile.bio ?? "");
    setEditing(true);
  }

  async function saveEdit() {
    try {
      await updateProfile.mutateAsync({ displayName, bio: bio || null });
      toast.success("Profile updated");
      setEditing(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  async function handleFollow() {
    try {
      await toggleFollow.mutateAsync(username);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4 md:p-6">
      <Card>
        <CardContent className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
          <Avatar className="h-20 w-20">
            <AvatarImage src={profile.avatarUrl ?? undefined} />
            <AvatarFallback className="text-lg">{profile.displayName.slice(0, 2).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            {editing ? (
              <div className="space-y-2">
                <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Display name" />
                <Textarea value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Bio" rows={2} />
                <div className="flex justify-center gap-2 sm:justify-start">
                  <Button size="sm" onClick={saveEdit} disabled={updateProfile.isPending}>
                    Save
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setEditing(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                  <h1 className="font-heading text-xl font-semibold">{profile.displayName}</h1>
                  <span className="text-sm text-muted-foreground">@{profile.username}</span>
                </div>
                {profile.bio && <p className="mt-1 text-sm text-muted-foreground">{profile.bio}</p>}
                <div className="mt-2 flex justify-center gap-4 text-xs text-muted-foreground sm:justify-start">
                  <span>{profile.followerCount} followers</span>
                  <span>{profile.followingCount} following</span>
                  <span>Level {profile.level}</span>
                </div>
              </>
            )}
          </div>

          {!editing && (
            <div className="shrink-0">
              {profile.isSelf ? (
                <Button variant="outline" size="sm" onClick={startEditing}>
                  <DynamicIcon name="Pencil" className="h-4 w-4" /> Edit profile
                </Button>
              ) : (
                <Button size="sm" variant={profile.isFollowing ? "outline" : "default"} onClick={handleFollow}>
                  {profile.isFollowing ? "Following" : "Follow"}
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {profile.streak && (
        <div className="grid grid-cols-2 gap-3">
          <Card>
            <CardContent className="flex items-center gap-3">
              <DynamicIcon name="Flame" className="h-5 w-5 text-streak" />
              <div>
                <p className="font-heading text-lg font-semibold">{profile.streak.current}</p>
                <p className="text-xs text-muted-foreground">Current streak</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center gap-3">
              <DynamicIcon name="Trophy" className="h-5 w-5 text-primary" />
              <div>
                <p className="font-heading text-lg font-semibold">{profile.streak.best}</p>
                <p className="text-xs text-muted-foreground">Best streak</p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <div>
        <h2 className="mb-2 font-heading text-sm font-semibold">Badges</h2>
        {profile.badges.length === 0 ? (
          <p className="text-sm text-muted-foreground">No public badges yet.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {profile.badges.map((b) => (
              <span key={b.key} className="inline-flex items-center gap-1.5 rounded-full border border-coin/40 bg-coin/10 px-3 py-1 text-xs font-medium">
                <DynamicIcon name={b.icon} className="h-3.5 w-3.5" /> {b.name}
              </span>
            ))}
          </div>
        )}
      </div>

      <div>
        <h2 className="mb-2 font-heading text-sm font-semibold">Habits</h2>
        {profile.habits.length === 0 ? (
          <EmptyState icon="ListChecks" title="No public habits." className="py-8" />
        ) : (
          <div className="space-y-1.5">
            {profile.habits.map((h) => (
              <div key={h.name} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
                <span>{h.name}</span>
                <span className="text-xs text-muted-foreground">{h.category}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {profile.isSelf && (
        <p className="text-center text-xs text-muted-foreground">
          Control what&apos;s public from{" "}
          <Link href="/settings" className="underline underline-offset-4">
            Settings → Privacy
          </Link>
          .
        </p>
      )}
    </div>
  );
}
