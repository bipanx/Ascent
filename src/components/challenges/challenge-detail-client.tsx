"use client";

import Link from "next/link";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DynamicIcon } from "@/components/dynamic-icon";
import { celebrateCompletion } from "@/lib/celebrate";
import { useChallenge, useCheckInChallenge, useJoinChallenge, useLeaveChallenge } from "@/hooks/use-challenges";

export function ChallengeDetailClient({ id }: { id: string }) {
  const { data, isLoading } = useChallenge(id);
  const join = useJoinChallenge();
  const leave = useLeaveChallenge();
  const checkIn = useCheckInChallenge();

  if (isLoading || !data) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 p-4 md:p-6">
        <Skeleton className="h-24" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  const { challenge, myParticipation, leaderboard } = data;

  async function handleCheckIn() {
    try {
      const result = await checkIn.mutateAsync(id);
      celebrateCompletion({ xpEarned: 5, ...result } as never);
      toast.success(result.isComplete ? "Challenge complete!" : "Checked in for today");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  async function handleJoin() {
    try {
      await join.mutateAsync(id);
      toast.success("You're in!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  async function handleLeave() {
    try {
      await leave.mutateAsync(id);
      toast.success("Left the challenge");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-6">
      <Link href="/challenges" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <DynamicIcon name="ChevronLeft" className="h-4 w-4" /> All challenges
      </Link>

      <PageHeader title={challenge.title} description={challenge.description} />

      <Card>
        <CardContent className="flex flex-wrap items-center gap-6">
          <Stat label="Duration" value={`${challenge.durationDays} days`} />
          <Stat label="XP reward" value={`+${challenge.xpReward}`} />
          <Stat label="Coin reward" value={`+${challenge.coinReward}`} />
          <div className="ml-auto">
            {!myParticipation || myParticipation.status === "LEFT" ? (
              <Button onClick={handleJoin} disabled={join.isPending}>
                Join challenge
              </Button>
            ) : myParticipation.status === "COMPLETED" ? (
              <Button disabled variant="secondary">
                <DynamicIcon name="Trophy" className="h-4 w-4" /> Completed
              </Button>
            ) : (
              <div className="flex gap-2">
                <Button onClick={handleCheckIn} disabled={checkIn.isPending}>
                  Check in today
                </Button>
                <Button variant="outline" onClick={handleLeave} disabled={leave.isPending}>
                  Leave
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {myParticipation && myParticipation.status !== "LEFT" && (
        <Card>
          <CardContent>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                Your progress · {myParticipation.daysCompleted}/{challenge.durationDays} days
              </span>
              <span className="font-medium">{myParticipation.progress}%</span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-primary transition-all" style={{ width: `${myParticipation.progress}%` }} />
            </div>
          </CardContent>
        </Card>
      )}

      <div>
        <h2 className="mb-3 font-heading text-lg font-semibold">Leaderboard</h2>
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">Rank</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>Progress</TableHead>
                  <TableHead className="text-right">Completion</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leaderboard.map((entry) => (
                  <TableRow key={entry.userId}>
                    <TableCell className="font-medium text-muted-foreground">{entry.rank}</TableCell>
                    <TableCell>
                      <Link href={`/profile/${entry.username}`} className="flex items-center gap-2 hover:underline">
                        <Avatar className="h-6 w-6">
                          <AvatarImage src={entry.avatarUrl ?? undefined} />
                          <AvatarFallback className="text-[10px]">{entry.displayName.slice(0, 2).toUpperCase()}</AvatarFallback>
                        </Avatar>
                        {entry.displayName}
                      </Link>
                    </TableCell>
                    <TableCell>{entry.daysCompleted} days</TableCell>
                    <TableCell className="text-right font-medium">{entry.progress}%</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-heading text-lg font-semibold">{value}</p>
    </div>
  );
}
