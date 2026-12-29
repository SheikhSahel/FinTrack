import type { Timestamp } from 'firebase/firestore';

export type SupportedCurrency =
  | 'BDT'
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'CAD'
  | 'AUD'
  | 'JPY'
  | 'INR'
  | 'SGD';

export type ThemePreference = 'dark' | 'light';

export type AccountType =
  | 'checking'
  | 'savings'
  | 'credit'
  | 'investment'
  | 'cash'
  | 'other';

export type CategoryType = 'income' | 'expense';

export type TransactionType = 'income' | 'expense' | 'transfer';

export type TransactionStatus = 'completed' | 'scheduled' | 'cancelled';

export type BudgetPeriod = 'monthly' | 'quarterly' | 'yearly';

export type RecurringFrequency =
  | 'weekly'
  | 'biweekly'
  | 'monthly'
  | 'quarterly'
  | 'yearly';

export type DashboardPeriod = '7d' | '30d' | '3m' | '6m' | '12m';

export type CashFlowGranularity = 'weekly' | 'monthly' | 'yearly';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  currency: SupportedCurrency;
  themePreference: ThemePreference;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CreateUserProfileInput {
  displayName: string;
  email: string;
  photoURL?: string;
  currency?: SupportedCurrency;
  themePreference?: ThemePreference;
}

export interface UpdateUserProfileInput {
  displayName?: string;
  photoURL?: string;
  currency?: SupportedCurrency;
  themePreference?: ThemePreference;
}

export interface Account {
  id: string;
  userId: string;
  name: string;
  type: AccountType;
  institution?: string;
  balance: number;
  currency: SupportedCurrency;
  isArchived: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CreateAccountInput {
  name: string;
  type: AccountType;
  institution?: string;
  balance: number;
  currency: SupportedCurrency;
}

export interface UpdateAccountInput {
  name?: string;
  type?: AccountType;
  institution?: string;
  currency?: SupportedCurrency;
  balance?: number;
  isArchived?: boolean;
}

export interface Category {
  id: string;
  userId: string;
  name: string;
  type: CategoryType;
  color: string;
  icon?: string;
  isDefault: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CreateCategoryInput {
  name: string;
  type: CategoryType;
  color: string;
  icon?: string;
  isDefault?: boolean;
}

export interface UpdateCategoryInput {
  name?: string;
  type?: CategoryType;
  color?: string;
  icon?: string;
  isDefault?: boolean;
}

export interface Transaction {
  id: string;
  userId: string;
  accountId: string;
  /** Destination account for account-to-account transfers (optional for legacy records). */
  destinationAccountId?: string;
  categoryId: string;
  type: TransactionType;
  /** Optional for backwards compatibility; defaults to 'completed' in calculations. */
  status?: TransactionStatus;
  /** Marks an expense refund (reduces expenses) or income reversal. */
  isRefund?: boolean;
  amount: number;
  currency: SupportedCurrency;
  description: string;
  notes?: string;
  occurredAt: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CreateTransactionInput {
  accountId: string;
  destinationAccountId?: string;
  categoryId: string;
  type: TransactionType;
  status?: TransactionStatus;
  isRefund?: boolean;
  amount: number;
  currency: SupportedCurrency;
  description: string;
  notes?: string;
  occurredAt: Date;
}

export interface UpdateTransactionInput {
  accountId?: string;
  destinationAccountId?: string | null;
  categoryId?: string;
  type?: TransactionType;
  status?: TransactionStatus;
  isRefund?: boolean;
  amount?: number;
  currency?: SupportedCurrency;
  description?: string;
  notes?: string;
  occurredAt?: Date;
}

export interface Budget {
  id: string;
  userId: string;
  categoryId: string;
  name: string;
  limitAmount: number;
  currency: SupportedCurrency;
  period: BudgetPeriod;
  monthKey: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CreateBudgetInput {
  categoryId: string;
  name: string;
  limitAmount: number;
  currency: SupportedCurrency;
  period: BudgetPeriod;
  monthKey: string;
}

export interface UpdateBudgetInput {
  categoryId?: string;
  name?: string;
  limitAmount?: number;
  currency?: SupportedCurrency;
  period?: BudgetPeriod;
  monthKey?: string;
}

export interface SavingsGoal {
  id: string;
  userId: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  currency: SupportedCurrency;
  targetDate?: Timestamp;
  isActive: boolean;
  notes?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CreateSavingsGoalInput {
  name: string;
  targetAmount: number;
  currentAmount: number;
  currency: SupportedCurrency;
  targetDate?: Date;
  isActive?: boolean;
  notes?: string;
}

export interface UpdateSavingsGoalInput {
  name?: string;
  targetAmount?: number;
  currentAmount?: number;
  currency?: SupportedCurrency;
  targetDate?: Date | null;
  isActive?: boolean;
  notes?: string;
}

export interface RecurringTransaction {
  id: string;
  userId: string;
  description: string;
  amount: number;
  currency: SupportedCurrency;
  type: 'income' | 'expense';
  categoryId: string;
  accountId?: string;
  frequency: RecurringFrequency;
  nextDueDate: Timestamp;
  isActive: boolean;
  notes?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CreateRecurringTransactionInput {
  description: string;
  amount: number;
  currency: SupportedCurrency;
  type: 'income' | 'expense';
  categoryId: string;
  accountId?: string;
  frequency: RecurringFrequency;
  nextDueDate: Date;
  isActive?: boolean;
  notes?: string;
}

export interface UpdateRecurringTransactionInput {
  description?: string;
  amount?: number;
  currency?: SupportedCurrency;
  type?: 'income' | 'expense';
  categoryId?: string;
  accountId?: string;
  frequency?: RecurringFrequency;
  nextDueDate?: Date;
  isActive?: boolean;
  notes?: string;
}
