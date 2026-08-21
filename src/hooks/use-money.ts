import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type {
  TransactionInput,
  AccountInput,
  CategoryInput,
  BudgetInput,
  SavingsGoalInput,
  SavingsContributionInput,
  InvestmentInput,
  InvestmentValueUpdateInput,
  AssetInput,
  LiabilityInput,
} from "@/lib/validations/finance";

export interface FinancialTransaction {
  id: string;
  type: "INCOME" | "EXPENSE";
  amount: number;
  currency: string;
  category: string;
  description: string | null;
  date: string;
  time: string | null;
  paymentMethod: string | null;
  notes: string | null;
  isRecurring: boolean;
  recurrenceInterval: string | null;
  accountId: string | null;
}

export interface BudgetStatus {
  id: string;
  category: string;
  period: string;
  amount: number;
  spent: number;
  remaining: number;
  percentUsed: number;
}

export interface SavingsGoal {
  id: string;
  name: string;
  category: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string | null;
  description: string | null;
  priority: string;
  status: string;
  linkedGoalId: string | null;
  percentComplete: number;
}

export interface SavingsContribution {
  id: string;
  savingsGoalId: string;
  type: "CONTRIBUTION" | "WITHDRAWAL";
  amount: number;
  note: string | null;
  date: string;
}

export interface Investment {
  id: string;
  name: string;
  type: string;
  amountInvested: number;
  currentValue: number;
  currency: string;
  purchaseDate: string | null;
  units: number | null;
  purchasePrice: number | null;
  notes: string | null;
  gain: number;
  returnPercent: number;
}

export interface PortfolioSummary {
  totalInvested: number;
  totalCurrentValue: number;
  totalGain: number;
  returnPercent: number;
  breakdown: { type: string; currentValue: number; percentOfPortfolio: number }[];
}

export interface FinancialAccount {
  id: string;
  name: string;
  type: string;
  currency: string;
  isArchived: boolean;
}

export interface FinancialCategory {
  id: string;
  name: string;
  kind: "EXPENSE" | "INCOME";
  icon: string;
  color: string;
}

export interface Asset {
  id: string;
  name: string;
  type: string;
  value: number;
  notes: string | null;
}

export interface Liability {
  id: string;
  name: string;
  type: string;
  balance: number;
  notes: string | null;
}

export interface FinancialOverview {
  incomeThisMonth: number;
  spentThisMonth: number;
  savedThisMonth: number;
  investedTotal: number;
  budget: { spent: number; total: number; percentUsed: number };
  topSavingsGoal: { id: string; name: string; currentAmount: number; targetAmount: number; percentComplete: number } | null;
  investmentValue: number;
  investmentReturnPercent: number;
  topSpending: { category: string; amount: number; percentOfTotal: number }[];
}

export interface NetWorth {
  savingsTotal: number;
  investmentsTotal: number;
  manualAssets: Asset[];
  manualAssetsTotal: number;
  totalAssets: number;
  liabilities: Liability[];
  totalLiabilities: number;
  netWorth: number;
}

function invalidateMoney(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: ["money"] });
  queryClient.invalidateQueries({ queryKey: ["dashboard"] });
}

// ---- Transactions ----------------------------------------------------

export function useTransactions(filters?: Record<string, string | undefined>) {
  const query = new URLSearchParams(Object.entries(filters ?? {}).filter(([, v]) => v) as [string, string][]).toString();
  return useQuery({
    queryKey: ["money", "transactions", filters ?? {}],
    queryFn: () => api.get<{ transactions: FinancialTransaction[] }>(`/api/finance/transactions${query ? `?${query}` : ""}`),
  });
}

export function useCreateTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<TransactionInput>) => api.post<{ transaction: FinancialTransaction }>("/api/finance/transactions", data),
    onSuccess: () => invalidateMoney(queryClient),
  });
}

export function useUpdateTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<TransactionInput> }) =>
      api.patch<{ transaction: FinancialTransaction }>(`/api/finance/transactions/${id}`, data),
    onSuccess: () => invalidateMoney(queryClient),
  });
}

export function useDeleteTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/finance/transactions/${id}`),
    onSuccess: () => invalidateMoney(queryClient),
  });
}

// ---- Budgets -----------------------------------------------------------

export function useBudgets() {
  return useQuery({ queryKey: ["money", "budgets"], queryFn: () => api.get<{ budgets: BudgetStatus[] }>("/api/finance/budgets") });
}

export function useCreateBudget() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<BudgetInput>) => api.post<{ budget: BudgetStatus }>("/api/finance/budgets", data),
    onSuccess: () => invalidateMoney(queryClient),
  });
}

export function useUpdateBudget() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<BudgetInput> }) => api.patch<{ budget: BudgetStatus }>(`/api/finance/budgets/${id}`, data),
    onSuccess: () => invalidateMoney(queryClient),
  });
}

export function useDeleteBudget() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/finance/budgets/${id}`),
    onSuccess: () => invalidateMoney(queryClient),
  });
}

// ---- Savings goals -------------------------------------------------------

export function useSavingsGoals() {
  return useQuery({ queryKey: ["money", "savings-goals"], queryFn: () => api.get<{ goals: SavingsGoal[] }>("/api/finance/savings-goals") });
}

export function useSavingsGoal(id: string | null) {
  return useQuery({
    queryKey: ["money", "savings-goals", id],
    queryFn: () => api.get<{ goal: SavingsGoal; contributions: SavingsContribution[] }>(`/api/finance/savings-goals/${id}`),
    enabled: !!id,
  });
}

export function useCreateSavingsGoal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<SavingsGoalInput>) => api.post<{ goal: SavingsGoal }>("/api/finance/savings-goals", data),
    onSuccess: () => invalidateMoney(queryClient),
  });
}

export function useUpdateSavingsGoal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<SavingsGoalInput> & { status?: string } }) =>
      api.patch<{ goal: SavingsGoal }>(`/api/finance/savings-goals/${id}`, data),
    onSuccess: () => invalidateMoney(queryClient),
  });
}

export function useDeleteSavingsGoal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/finance/savings-goals/${id}`),
    onSuccess: () => invalidateMoney(queryClient),
  });
}

export function useAddContribution() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ goalId, data }: { goalId: string; data: Partial<SavingsContributionInput> }) =>
      api.post<{ contribution: SavingsContribution; goal: SavingsGoal }>(`/api/finance/savings-goals/${goalId}/contributions`, data),
    onSuccess: () => invalidateMoney(queryClient),
  });
}

// ---- Investments ---------------------------------------------------------

export function useInvestments() {
  return useQuery({
    queryKey: ["money", "investments"],
    queryFn: () => api.get<{ investments: Investment[]; portfolio: PortfolioSummary }>("/api/finance/investments"),
  });
}

export function useCreateInvestment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<InvestmentInput>) => api.post<{ investment: Investment }>("/api/finance/investments", data),
    onSuccess: () => invalidateMoney(queryClient),
  });
}

export function useUpdateInvestment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<InvestmentInput> }) =>
      api.patch<{ investment: Investment }>(`/api/finance/investments/${id}`, data),
    onSuccess: () => invalidateMoney(queryClient),
  });
}

export function useDeleteInvestment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/finance/investments/${id}`),
    onSuccess: () => invalidateMoney(queryClient),
  });
}

export function useUpdateInvestmentValue() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<InvestmentValueUpdateInput> }) =>
      api.post<{ investment: Investment }>(`/api/finance/investments/${id}/value`, data),
    onSuccess: () => invalidateMoney(queryClient),
  });
}

// ---- Accounts & categories -----------------------------------------------

export function useAccounts() {
  return useQuery({ queryKey: ["money", "accounts"], queryFn: () => api.get<{ accounts: FinancialAccount[] }>("/api/finance/accounts") });
}

export function useCreateAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<AccountInput>) => api.post<{ account: FinancialAccount }>("/api/finance/accounts", data),
    onSuccess: () => invalidateMoney(queryClient),
  });
}

export function useCategories() {
  return useQuery({ queryKey: ["money", "categories"], queryFn: () => api.get<{ categories: FinancialCategory[] }>("/api/finance/categories") });
}

export function useCreateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<CategoryInput>) => api.post<{ category: FinancialCategory }>("/api/finance/categories", data),
    onSuccess: () => invalidateMoney(queryClient),
  });
}

// ---- Net worth (assets & liabilities) -------------------------------------

export function useAssets() {
  return useQuery({ queryKey: ["money", "assets"], queryFn: () => api.get<{ assets: Asset[] }>("/api/finance/assets") });
}

export function useCreateAsset() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<AssetInput>) => api.post<{ asset: Asset }>("/api/finance/assets", data),
    onSuccess: () => invalidateMoney(queryClient),
  });
}

export function useDeleteAsset() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/finance/assets/${id}`),
    onSuccess: () => invalidateMoney(queryClient),
  });
}

export function useLiabilities() {
  return useQuery({ queryKey: ["money", "liabilities"], queryFn: () => api.get<{ liabilities: Liability[] }>("/api/finance/liabilities") });
}

export function useCreateLiability() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<LiabilityInput>) => api.post<{ liability: Liability }>("/api/finance/liabilities", data),
    onSuccess: () => invalidateMoney(queryClient),
  });
}

export function useDeleteLiability() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/finance/liabilities/${id}`),
    onSuccess: () => invalidateMoney(queryClient),
  });
}

// ---- Overview, reports, monthly review ------------------------------------

export function useFinancialOverview() {
  return useQuery({
    queryKey: ["money", "overview"],
    queryFn: () => api.get<{ overview: FinancialOverview; netWorth: NetWorth }>("/api/finance/overview"),
  });
}

export interface FinancialReport {
  period: { start: string; end: string; granularity: string };
  totals: { income: number; expenses: number; saved: number; investmentValue: number };
  incomeVsExpenseSeries: { bucket: string; income: number; expenses: number }[];
  spendingByCategory: { category: string; amount: number; percentOfTotal: number }[];
  savingsTrend: { bucket: string; amount: number; cumulative: number }[];
  investmentValue: { totalCurrentValue: number; totalGain: number; returnPercent: number };
  budgetPerformance: BudgetStatus[];
}

export function useFinancialReport(period: string) {
  return useQuery({
    queryKey: ["money", "reports", period],
    queryFn: () => api.get<{ report: FinancialReport }>(`/api/finance/reports?period=${period}`),
  });
}

export interface MonthlyFinancialReview {
  id: string;
  month: string;
  income: number;
  expenses: number;
  saved: number;
  invested: number;
  topCategory: string | null;
  topCategoryAmount: number | null;
  savingsGoalProgress: number | null;
  investmentReturnPercent: number | null;
  aiSummary: string;
}

export function useMonthlyFinancialReview() {
  return useQuery({
    queryKey: ["money", "monthly-review"],
    queryFn: () => api.get<{ review: MonthlyFinancialReview }>("/api/finance/monthly-review"),
    staleTime: 1000 * 60 * 30,
  });
}
