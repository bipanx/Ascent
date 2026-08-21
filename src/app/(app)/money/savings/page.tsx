import type { Metadata } from "next";
import { SavingsClient } from "@/components/money/savings-client";

export const metadata: Metadata = { title: "Savings" };

export default function SavingsPage() {
  return <SavingsClient />;
}
