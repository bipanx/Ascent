import type { Metadata } from "next";
import { FinancialGoalsClient } from "@/components/money/financial-goals-client";

export const metadata: Metadata = { title: "Financial Goals" };

export default function FinancialGoalsPage() {
  return <FinancialGoalsClient />;
}
