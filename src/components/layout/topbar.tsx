"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DynamicIcon } from "@/components/dynamic-icon";
import { useNotifications } from "@/hooks/use-notifications";
import type { Session } from "next-auth";

export function Topbar({ session }: { session: Session }) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const { data } = useNotifications();
  const unread = data?.unreadCount ?? 0;
  const displayName = session.user.name ?? "there";
  const initials = displayName.slice(0, 2).toUpperCase();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background/80 px-4 backdrop-blur-sm md:px-6">
      <div className="md:hidden">
        <Link href="/dashboard" className="font-heading text-lg font-semibold">
          Ascent
        </Link>
      </div>
      <div className="hidden md:block" />

      <div className="flex items-center gap-1.5">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Toggle theme"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        >
          <DynamicIcon name={theme === "dark" ? "Sun" : "Moon"} className="h-[18px] w-[18px]" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          aria-label="Notifications"
          className="relative"
          render={
            <Link href="/notifications">
              <DynamicIcon name="Bell" className="h-[18px] w-[18px]" />
              {unread > 0 && (
                <Badge className="absolute -top-1 -right-1 h-4 min-w-4 justify-center rounded-full px-1 text-[10px]">
                  {unread > 9 ? "9+" : unread}
                </Badge>
              )}
            </Link>
          }
        />

        <DropdownMenu>
          <DropdownMenuTrigger className="ml-1 flex items-center gap-2 rounded-full">
            <Avatar className="h-8 w-8">
              <AvatarImage src={session.user.image ?? undefined} alt={displayName} />
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuLabel className="truncate">{displayName}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => router.push("/profile")}>
              <DynamicIcon name="CircleUserRound" className="h-4 w-4" /> Profile
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push("/settings")}>
              <DynamicIcon name="Settings" className="h-4 w-4" /> Settings
            </DropdownMenuItem>
            {session.user.role === "ADMIN" && (
              <DropdownMenuItem onClick={() => router.push("/admin")}>
                <DynamicIcon name="ShieldCheck" className="h-4 w-4" /> Admin
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={() => signOut({ callbackUrl: "/" })}>
              <DynamicIcon name="LogOut" className="h-4 w-4" /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
