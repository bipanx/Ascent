import type { Metadata } from "next";
import { SpendingClient } from "@/components/money/spending-client";

export const metadata: Metadata = { title: "Spending" };

export default function SpendingPage() {
  return <SpendingClient />;
}
