import { z } from "zod";
import { toMinor } from "@/lib/money";

/**
 * Personal Finance module (money spec §1-44). Default category/type lists
 * live here as code, exactly like TASK_CATEGORIES/HABIT_CATEGORIES —
 * FinancialCategory (prisma/schema.prisma) only holds ones a user adds
 * themselves (money spec §5).
 */

export const EXPENSE_CATEGORIES = [
  "Food",
  "Transport",
  "Housing",
  "Bills",
  "Shopping",
  "Education",
  "Health",
  "Entertainment",
  "Travel",
  "Family",
  "Subscriptions",
  "Personal",
  // Money given to a person rather than spent on a good/service (e.g. "gave
  // Sandesh 3000") — logged as an EXPENSE with this category + `payee` set,
  // via AI Daily Capture (P6). See FinancialTransaction.payee.
  "Transfer",
  "Other",
] as const;

export const INCOME_CATEGORIES = [
  "Salary",
  "Freelance",
  "Business",
  "Bonus",
  "Investment Income",
  "Gift",
  "Other",
] as const;

export const PAYMENT_METHODS = ["CASH", "CARD", "BANK_TRANSFER", "MOBILE_WALLET", "OTHER"] as const;
export const RECURRENCE_INTERVALS = ["DAILY", "WEEKLY", "MONTHLY", "YEARLY"] as const;
export const ACCOUNT_TYPES = ["CASH", "BANK", "WALLET", "SAVINGS_ACCOUNT", "INVESTMENT_ACCOUNT", "OTHER"] as const;
export const BUDGET_PERIODS = ["MONTHLY", "WEEKLY", "CUSTOM"] as const;

export const SAVINGS_GOAL_CATEGORIES = ["EMERGENCY_FUND", "LAPTOP", "TRAVEL", "EDUCATION", "HOUSE", "CAR", "CUSTOM"] as const;
export const SAVINGS_GOAL_PRIORITIES = ["LOW", "MEDIUM", "HIGH"] as const;
export const SAVINGS_GOAL_STATUSES = ["ACTIVE", "COMPLETED", "ARCHIVED"] as const;
export const CONTRIBUTION_TYPES = ["CONTRIBUTION", "WITHDRAWAL"] as const;

export const INVESTMENT_TYPES = [
  "STOCK",
  "MUTUAL_FUND",
  "ETF",
  "BOND",
  "FIXED_DEPOSIT",
  "GOLD",
  "REAL_ESTATE",
  "CRYPTO",
  "OTHER",
] as const;

export const ASSET_TYPES = ["CASH", "PROPERTY", "OTHER"] as const;
export const LIABILITY_TYPES = ["LOAN", "CREDIT_CARD", "OTHER"] as const;

/** Architecture supports multiple currencies (money spec §30) — NPR is just the default. */
export const CURRENCIES = ["NPR", "USD", "EUR", "GBP", "INR", "AUD", "CAD"] as const;

/**
 * Reports page period selector (money spec §21). Lives here (not
 * src/lib/finance/period.ts) so client components can import it without
 * pulling in that file's server-only Prisma/AIService dependencies.
 */
export const REPORT_PERIODS = ["THIS_WEEK", "THIS_MONTH", "LAST_MONTH", "THIS_YEAR", "CUSTOM"] as const;
export type ReportPeriod = (typeof REPORT_PERIODS)[number];

const currencySchema = z.enum(CURRENCIES).default("NPR");
/** Accepts a major-unit amount (what a form/chat message deals in, e.g. 500.5) and stores minor units. */
const amountSchema = z.coerce.number().positive("Amount must be greater than zero").transform(toMinor);

export const transactionInputSchema = z.object({
  type: z.enum(["INCOME", "EXPENSE"]),
  amount: amountSchema,
  currency: currencySchema,
  category: z.string().trim().min(1).max(40),
  categoryId: z.string().optional().nullable(),
  accountId: z.string().optional().nullable(),
  description: z.string().max(500).optional().nullable(),
  date: z.coerce.date(),
  time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm")
    .optional()
    .nullable(),
  paymentMethod: z.enum(PAYMENT_METHODS).optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
  isRecurring: z.boolean().default(false),
  recurrenceInterval: z.enum(RECURRENCE_INTERVALS).optional().nullable(),
  attachmentUrl: z.string().url().max(500).optional().nullable(),
});
export type TransactionInput = z.infer<typeof transactionInputSchema>;

export const transactionUpdateSchema = transactionInputSchema.partial();
export type TransactionUpdateInput = z.infer<typeof transactionUpdateSchema>;

export const accountInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  type: z.enum(ACCOUNT_TYPES),
  currency: currencySchema,
  isArchived: z.boolean().default(false),
});
export type AccountInput = z.infer<typeof accountInputSchema>;

export const categoryInputSchema = z.object({
  name: z.string().trim().min(1).max(40),
  kind: z.enum(["EXPENSE", "INCOME"]),
  icon: z.string().max(40).default("Wallet"),
  color: z.string().max(20).default("#6366F1"),
});
export type CategoryInput = z.infer<typeof categoryInputSchema>;

export const budgetInputSchema = z.object({
  category: z.string().trim().min(1).max(40),
  period: z.enum(BUDGET_PERIODS).default("MONTHLY"),
  amount: amountSchema,
  startDate: z.coerce.date().optional().nullable(),
  endDate: z.coerce.date().optional().nullable(),
});
export type BudgetInput = z.infer<typeof budgetInputSchema>;
export const budgetUpdateSchema = budgetInputSchema.partial();

export const savingsGoalInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  category: z.enum(SAVINGS_GOAL_CATEGORIES).default("CUSTOM"),
  targetAmount: amountSchema,
  targetDate: z.coerce.date().optional().nullable(),
  description: z.string().max(500).optional().nullable(),
  priority: z.enum(SAVINGS_GOAL_PRIORITIES).default("MEDIUM"),
  linkedGoalId: z.string().optional().nullable(),
});
export type SavingsGoalInput = z.infer<typeof savingsGoalInputSchema>;

export const savingsGoalUpdateSchema = savingsGoalInputSchema.partial().extend({
  status: z.enum(SAVINGS_GOAL_STATUSES).optional(),
});
export type SavingsGoalUpdateInput = z.infer<typeof savingsGoalUpdateSchema>;

export const savingsContributionInputSchema = z.object({
  type: z.enum(CONTRIBUTION_TYPES).default("CONTRIBUTION"),
  amount: amountSchema,
  note: z.string().max(500).optional().nullable(),
  date: z.coerce.date().optional(),
});
export type SavingsContributionInput = z.infer<typeof savingsContributionInputSchema>;

export const investmentInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  type: z.enum(INVESTMENT_TYPES),
  amountInvested: amountSchema,
  currentValue: amountSchema,
  currency: currencySchema,
  purchaseDate: z.coerce.date().optional().nullable(),
  units: z.coerce.number().positive().optional().nullable(),
  purchasePrice: z.coerce.number().positive().transform(toMinor).optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
});
export type InvestmentInput = z.infer<typeof investmentInputSchema>;
export const investmentUpdateSchema = investmentInputSchema.partial();

export const investmentValueUpdateSchema = z.object({
  currentValue: amountSchema,
  note: z.string().max(500).optional().nullable(),
});
export type InvestmentValueUpdateInput = z.infer<typeof investmentValueUpdateSchema>;

export const assetInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  type: z.enum(ASSET_TYPES),
  value: amountSchema,
  notes: z.string().max(500).optional().nullable(),
});
export type AssetInput = z.infer<typeof assetInputSchema>;
export const assetUpdateSchema = assetInputSchema.partial();

export const liabilityInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  type: z.enum(LIABILITY_TYPES),
  balance: amountSchema,
  notes: z.string().max(500).optional().nullable(),
});
export type LiabilityInput = z.infer<typeof liabilityInputSchema>;
export const liabilityUpdateSchema = liabilityInputSchema.partial();

export const transactionFiltersSchema = z.object({
  type: z.enum(["INCOME", "EXPENSE"]).optional(),
  category: z.string().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  minAmount: z.coerce.number().optional(),
  maxAmount: z.coerce.number().optional(),
  search: z.string().optional(),
});
