import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { DynamicIcon } from "@/components/dynamic-icon";
import { APP_NAME } from "@/lib/constants";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== "ADMIN") redirect("/dashboard");

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="flex h-14 items-center gap-3 border-b border-border bg-background px-4">
        <Link href="/dashboard" className="flex items-center gap-2 font-heading font-semibold">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <DynamicIcon name="Mountain" className="h-4 w-4" />
          </div>
          {APP_NAME}
        </Link>
        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">Admin</span>
        <Link href="/dashboard" className="ml-auto text-sm text-muted-foreground hover:text-foreground">
          Back to app
        </Link>
      </header>
      <main>{children}</main>
    </div>
  );
}
