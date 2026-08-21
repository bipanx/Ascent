import type { Metadata } from "next";
import { TransactionsClient } from "@/components/money/transactions-client";

export const metadata: Metadata = { title: "Transactions" };

export default function TransactionsPage() {
  return <TransactionsClient />;
}
