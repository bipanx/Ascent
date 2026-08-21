import type { Metadata } from "next";
import { MoneyOverviewClient } from "@/components/money/money-overview-client";

export const metadata: Metadata = { title: "Money" };

export default function MoneyPage() {
  return <MoneyOverviewClient />;
}
