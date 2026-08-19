import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AppShell } from "@/components/layout/app-shell";

export default async function AppGroupLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  // Middleware already redirects unauthenticated requests away from these
  // routes — this is the defense-in-depth check for direct server access.
  if (!session?.user) redirect("/login");

  return <AppShell session={session}>{children}</AppShell>;
}
