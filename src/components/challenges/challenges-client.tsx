"use client";

import Link from "next/link";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { DynamicIcon } from "@/components/dynamic-icon";
import { useChallenges, useJoinChallenge } from "@/hooks/use-challenges";

export function ChallengesClient() {
  const { data, isLoading } = useChallenges();
  const join = useJoinChallenge();

  async function handleJoin(id: string) {
    try {
      await join.mutateAsync(id);
      toast.success("You're in! Check in daily to build your streak.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 md:p-6">
      <PageHeader title="Challenges" description="Healthy competition and shared accountability." />

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      ) : !data?.challenges.length ? (
        <EmptyState icon="Swords" title="New challenges are coming soon." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {data.challenges.map((c) => (
            <Card key={c.id}>
              <CardContent className="flex h-full flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <DynamicIcon name="Swords" className="h-5 w-5" />
                  </div>
                  {c.isFeatured && <Badge className="text-[10px]">Featured</Badge>}
                </div>
                <div>
                  <Link href={`/challenges/${c.id}`} className="font-heading font-semibold hover:underline">
                    {c.title}
                  </Link>
                  <p className="mt-1 text-sm text-muted-foreground">{c.description}</p>
                </div>
                <div className="mt-auto flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    {c.category} · {c.durationDays} days · {c.participantCount} joined
                  </span>
                </div>
                {c.myParticipation ? (
                  <div className="space-y-1.5">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div className="h-full bg-primary" style={{ width: `${c.myParticipation.progress}%` }} />
                    </div>
                    <Button size="sm" variant="outline" className="w-full" render={<Link href={`/challenges/${c.id}`}>View progress</Link>} />
                  </div>
                ) : (
                  <Button size="sm" onClick={() => handleJoin(c.id)} disabled={join.isPending}>
                    Join challenge
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
