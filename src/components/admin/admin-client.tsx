"use client";

import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { DynamicIcon } from "@/components/dynamic-icon";
import { PageHeader } from "@/components/page-header";
import { useAdminReports, useAdminStats, useAdminUsers, useUpdateReportStatus } from "@/hooks/use-admin";

const PHASE_2_SECTIONS = [
  { icon: "GraduationCap", title: "Courses management", description: "Create and edit courses/lessons from the admin UI." },
  { icon: "Swords", title: "Challenges management", description: "Create and schedule new community challenges." },
  { icon: "Trophy", title: "Badge management", description: "Define new badges and criteria without a redeploy." },
  { icon: "Bell", title: "Notification broadcast", description: "Send announcements to all or segmented users." },
  { icon: "ChartLine", title: "Product analytics", description: "Signups, retention, engagement funnels (spec §35)." },
  { icon: "Users", title: "Community moderation queue", description: "Bulk moderation tools beyond individual reports." },
];

export function AdminClient() {
  const { data: stats, isLoading: statsLoading } = useAdminStats();
  const { data: usersData, isLoading: usersLoading } = useAdminUsers();
  const { data: reportsData, isLoading: reportsLoading } = useAdminReports();
  const updateReport = useUpdateReportStatus();

  async function handleReportAction(id: string, status: string) {
    try {
      await updateReport.mutateAsync({ id, status });
      toast.success("Report updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 md:p-6">
      <PageHeader title="Admin" description="Users, community moderation, and product oversight." />

      <Tabs defaultValue="dashboard">
        <TabsList>
          <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="reports">
            Reports {stats && stats.openReportCount > 0 && <Badge className="ml-1">{stats.openReportCount}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="more">More</TabsTrigger>
        </TabsList>

        <TabsContent value="dashboard" className="space-y-4">
          {statsLoading || !stats ? (
            <Skeleton className="h-24" />
          ) : (
            <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
              <StatCard icon="Users" label="Users" value={stats.userCount} />
              <StatCard icon="MessageCircle" label="Posts" value={stats.postCount} />
              <StatCard icon="Flag" label="Open reports" value={stats.openReportCount} />
              <StatCard icon="Swords" label="Challenges" value={stats.challengeCount} />
              <StatCard icon="GraduationCap" label="Courses" value={stats.courseCount} />
              <StatCard icon="CircleCheckBig" label="Completions today" value={stats.habitCompletionsToday} />
            </div>
          )}
        </TabsContent>

        <TabsContent value="users">
          <Card>
            <CardContent className="p-0">
              {usersLoading || !usersData ? (
                <Skeleton className="m-4 h-48" />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Level</TableHead>
                      <TableHead>Joined</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {usersData.users.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell>{u.profile?.displayName ?? "—"}</TableCell>
                        <TableCell className="text-muted-foreground">{u.email}</TableCell>
                        <TableCell>
                          <Badge variant={u.role === "ADMIN" ? "default" : "secondary"} className="text-[10px]">
                            {u.role}
                          </Badge>
                        </TableCell>
                        <TableCell>{u.profile?.level ?? "—"}</TableCell>
                        <TableCell className="text-muted-foreground">{new Date(u.createdAt).toLocaleDateString()}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reports" className="space-y-3">
          {reportsLoading || !reportsData ? (
            <Skeleton className="h-48" />
          ) : reportsData.reports.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No reports filed.</p>
          ) : (
            reportsData.reports.map((r) => (
              <Card key={r.id}>
                <CardContent className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <Badge variant="secondary" className="text-[10px]">{r.targetType}</Badge>
                    <Badge variant={r.status === "OPEN" ? "default" : "secondary"} className="text-[10px]">{r.status}</Badge>
                  </div>
                  <p className="text-sm font-medium">{r.reason}</p>
                  {(r.post || r.comment) && (
                    <p className="rounded-lg bg-muted/50 p-2 text-xs text-muted-foreground">
                      &ldquo;{(r.post?.content ?? r.comment?.content ?? "").slice(0, 200)}&rdquo;
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">Reported by {r.reporter.profile?.displayName ?? "a member"}</p>
                  {r.status === "OPEN" && (
                    <div className="flex gap-2 pt-1">
                      <Button size="sm" variant="outline" onClick={() => handleReportAction(r.id, "DISMISSED")}>
                        Dismiss
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => handleReportAction(r.id, "ACTIONED")}>
                        Remove content
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="more" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PHASE_2_SECTIONS.map((s) => (
            <Card key={s.title} className="opacity-70">
              <CardContent>
                <DynamicIcon name={s.icon} className="h-5 w-5 text-muted-foreground" />
                <p className="mt-2 text-sm font-semibold">{s.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">{s.description}</p>
                <Badge variant="secondary" className="mt-2 text-[10px]">Phase 2</Badge>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function StatCard({ icon, label, value }: { icon: string; label: string; value: number }) {
  return (
    <Card>
      <CardContent>
        <DynamicIcon name={icon} className="h-4 w-4 text-muted-foreground" />
        <p className="mt-2 font-heading text-xl font-semibold">{value}</p>
        <p className="text-xs text-muted-foreground">{label}</p>
      </CardContent>
    </Card>
  );
}
