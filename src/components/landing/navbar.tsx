import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DynamicIcon } from "@/components/dynamic-icon";
import { APP_NAME } from "@/lib/constants";

const LINKS = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#features", label: "Features" },
  { href: "#challenges", label: "Challenges" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "FAQ" },
];

export function Navbar({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 md:px-6">
        <Link href="/" className="flex items-center gap-2 font-heading text-lg font-semibold">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <DynamicIcon name="Mountain" className="h-[18px] w-[18px]" />
          </div>
          {APP_NAME}
        </Link>

        <nav className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="hover:text-foreground">
              {l.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {signedIn ? (
            <Button render={<Link href="/dashboard">Go to dashboard</Link>} />
          ) : (
            <>
              <Button variant="ghost" className="hidden sm:inline-flex" render={<Link href="/login">Sign in</Link>} />
              <Button render={<Link href="/register">Start Your Journey</Link>} />
            </>
          )}
        </div>
      </div>
    </header>
  );
}
