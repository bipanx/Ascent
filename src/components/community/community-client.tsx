"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { DynamicIcon } from "@/components/dynamic-icon";
import { PostCard } from "./post-card";
import { CreatePostDialog } from "./create-post-dialog";
import { usePosts } from "@/hooks/use-community";
import { POST_TYPE_LABELS } from "@/lib/constants";

const TABS = [{ value: "all", label: "All" }, ...Object.entries(POST_TYPE_LABELS).map(([value, meta]) => ({ value, label: meta.label }))];

export function CommunityClient() {
  const { data: session } = useSession();
  const [tab, setTab] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const { data, isLoading } = usePosts(tab === "all" ? undefined : tab);

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4 md:p-6">
      <PageHeader
        title="Community"
        description="Accountability and encouragement, not vanity metrics."
        action={
          <Button onClick={() => setDialogOpen(true)}>
            <DynamicIcon name="Plus" className="h-4 w-4" /> Share
          </Button>
        }
      />

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex-wrap">
          {TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value}>
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      ) : !data?.posts.length ? (
        <EmptyState
          icon="Users"
          title="Be the first person to share your progress."
          description="Achievements, struggles, and questions all help others stay accountable."
          action={
            <Button className="mt-2" onClick={() => setDialogOpen(true)}>
              Share something
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {data.posts.map((post) => (
            <PostCard key={post.id} post={post} currentUserId={session?.user?.id} />
          ))}
        </div>
      )}

      <CreatePostDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  );
}
