import type { Metadata } from "next";
import { InvestmentsClient } from "@/components/money/investments-client";

export const metadata: Metadata = { title: "Investments" };

export default function InvestmentsPage() {
  return <InvestmentsClient />;
}
