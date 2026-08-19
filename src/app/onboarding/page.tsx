import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { DynamicIcon } from "@/components/dynamic-icon";
import { APP_NAME } from "@/lib/constants";
import { OnboardingFlow } from "@/components/onboarding/onboarding-flow";

export const metadata: Metadata = { title: "Set up your plan" };

export default async function OnboardingPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="p-6">
        <Link href="/dashboard" className="inline-flex items-center gap-2 font-heading text-lg font-semibold">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <DynamicIcon name="Mountain" className="h-[18px] w-[18px]" />
          </div>
          {APP_NAME}
        </Link>
      </header>
      <main className="px-4 pb-20">
        <OnboardingFlow />
      </main>
    </div>
  );
}
