import Link from "next/link";
import { DynamicIcon } from "@/components/dynamic-icon";
import { APP_NAME } from "@/lib/constants";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-muted/30">
      <header className="p-6">
        <Link href="/" className="inline-flex items-center gap-2 font-heading text-lg font-semibold">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <DynamicIcon name="Mountain" className="h-[18px] w-[18px]" />
          </div>
          {APP_NAME}
        </Link>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
