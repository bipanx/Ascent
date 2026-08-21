"use client";

import { useState } from "react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { DynamicIcon } from "@/components/dynamic-icon";
import { TransactionCard } from "./transaction-card";
import { TransactionFormDialog } from "./transaction-form-dialog";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/lib/validations/finance";
import { useTransactions, type FinancialTransaction } from "@/hooks/use-money";

const ALL = "__all__";

/** Full searchable/filterable history of both income and expenses (money spec §8). */
export function TransactionsClient() {
  const [type, setType] = useState(ALL);
  const [category, setCategory] = useState(ALL);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<FinancialTransaction | null>(null);

  const { data, isLoading } = useTransactions({
    type: type === ALL ? undefined : type,
    category: category === ALL ? undefined : category,
    search: search || undefined,
  });

  const categories = type === "INCOME" ? INCOME_CATEGORIES : type === "EXPENSE" ? EXPENSE_CATEGORIES : [...new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES])];

  function openCreate() {
    setEditingTransaction(null);
    setDialogOpen(true);
  }

  function openEdit(t: FinancialTransaction) {
    setEditingTransaction(t);
    setDialogOpen(true);
  }

  const transactions = data?.transactions ?? [];

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-6">
      <PageHeader
        title="Transactions"
        description="Your full income and expense history."
        action={
          <Button onClick={openCreate}>
            <DynamicIcon name="Plus" className="h-4 w-4" /> Add transaction
          </Button>
        }
      />

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <DynamicIcon name="Search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search transactions..." className="pl-9" />
        </div>
        <Select value={type} onValueChange={(v) => { if (!v) return; setType(v); setCategory(ALL); }}>
          <SelectTrigger className="w-full sm:w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All types</SelectItem>
            <SelectItem value="EXPENSE">Expense</SelectItem>
            <SelectItem value="INCOME">Income</SelectItem>
          </SelectContent>
        </Select>
        <Select value={category} onValueChange={(v) => v && setCategory(v)}>
          <SelectTrigger className="w-full sm:w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All categories</SelectItem>
            {categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-2.5">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : transactions.length === 0 ? (
        <EmptyState
          icon="Receipt"
          title="No spending recorded yet."
          description="Start tracking your money to understand where it goes."
          action={<Button onClick={openCreate} className="mt-2">Add transaction</Button>}
        />
      ) : (
        <div className="space-y-2.5">
          {transactions.map((t) => (
            <TransactionCard key={t.id} transaction={t} onEdit={() => openEdit(t)} />
          ))}
        </div>
      )}

      <TransactionFormDialog open={dialogOpen} onOpenChange={setDialogOpen} transaction={editingTransaction} />
    </div>
  );
}
