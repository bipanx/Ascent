"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DynamicIcon } from "@/components/dynamic-icon";
import { api } from "@/lib/api-client";

function VerifyEmailBody() {
  const searchParams = useSearchParams();
  const email = searchParams.get("email") ?? "";
  const token = searchParams.get("token") ?? "";
  const [status, setStatus] = useState<"loading" | "success" | "error">(() =>
    !email || !token ? "error" : "loading"
  );

  useEffect(() => {
    if (!email || !token) return;
    api
      .post("/api/auth/verify-email", { email, token })
      .then(() => setStatus("success"))
      .catch(() => setStatus("error"));
  }, [email, token]);

  if (status === "loading") {
    return <p className="text-sm text-muted-foreground">Verifying...</p>;
  }

  if (status === "error") {
    return (
      <p className="text-sm text-muted-foreground">
        This verification link is invalid or has expired. You can request a new one from{" "}
        <Link href="/settings" className="underline underline-offset-4">
          Settings
        </Link>
        .
      </p>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-success/15">
        <DynamicIcon name="CircleCheckBig" className="h-7 w-7 text-success" />
      </div>
      <p className="text-sm text-muted-foreground">Your email is verified.</p>
      <Button render={<Link href="/dashboard">Go to dashboard</Link>} />
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl">Verify your email</CardTitle>
        <CardDescription>One quick step to secure your account.</CardDescription>
      </CardHeader>
      <CardContent>
        <Suspense>
          <VerifyEmailBody />
        </Suspense>
      </CardContent>
    </Card>
  );
}
