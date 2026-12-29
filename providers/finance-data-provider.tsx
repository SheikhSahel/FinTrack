'use client';

import * as React from 'react';
import {
  createAccount,
  createBudget,
  createCategory,
  createRecurringTransaction,
  createSavingsGoal,
  createStarterCategories,
  createTransaction,
  deleteAccount,
  deleteBudget,
  deleteCategory,
  deleteRecurringTransaction,
  deleteSavingsGoal,
  deleteTransaction,
  listAccounts,
  listBudgets,
  listCategories,
  listRecurringTransactions,
  listSavingsGoals,
  listTransactions,
  setAccountArchived,
  updateAccountBalance,
  updateAccountMetadata,
  updateBudget,
  updateRecurringTransaction,
  updateSavingsGoal,
  updateTransaction,
} from '@/lib/services/firestore';
import { getFirestoreOfflineMessage } from '@/lib/firebase/errors';
import { DEFAULT_CURRENCY } from '@/lib/validation';
import { useAuth } from '@/hooks/use-auth';
import type {
  Account,
  Budget,
  Category,
  CreateAccountInput,
  CreateBudgetInput,
  CreateCategoryInput,
  CreateRecurringTransactionInput,
  CreateSavingsGoalInput,
  CreateTransactionInput,
  RecurringTransaction,
  SavingsGoal,
  SupportedCurrency,
  Transaction,
  UpdateAccountInput,
  UpdateBudgetInput,
  UpdateRecurringTransactionInput,
  UpdateSavingsGoalInput,
  UpdateTransactionInput,
} from '@/types';

interface FinanceDataContextValue {
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  savingsGoals: SavingsGoal[];
  recurringTransactions: RecurringTransaction[];
  baseCurrency: SupportedCurrency;
  loading: boolean;
  error: string | null;
  canPersist: boolean;
  refreshAll: () => Promise<void>;
  addAccount: (input: CreateAccountInput) => Promise<string>;
  editAccount: (
    accountId: string,
    input: Pick<UpdateAccountInput, 'name' | 'type' | 'institution' | 'currency'>
  ) => Promise<void>;
  setBalance: (accountId: string, balance: number) => Promise<void>;
  toggleArchiveAccount: (accountId: string, isArchived: boolean) => Promise<void>;
  removeAccount: (accountId: string) => Promise<void>;
  addCategory: (input: CreateCategoryInput) => Promise<string>;
  seedStarterCategories: () => Promise<number>;
  removeCategory: (categoryId: string) => Promise<void>;
  addTransaction: (input: CreateTransactionInput) => Promise<string>;
  editTransaction: (
    transactionId: string,
    input: UpdateTransactionInput
  ) => Promise<void>;
  removeTransaction: (transactionId: string) => Promise<void>;
  addBudget: (input: CreateBudgetInput) => Promise<string>;
  editBudget: (budgetId: string, input: UpdateBudgetInput) => Promise<void>;
  removeBudget: (budgetId: string) => Promise<void>;
  addSavingsGoal: (input: CreateSavingsGoalInput) => Promise<string>;
  editSavingsGoal: (
    goalId: string,
    input: UpdateSavingsGoalInput
  ) => Promise<void>;
  removeSavingsGoal: (goalId: string) => Promise<void>;
  addRecurringTransaction: (
    input: CreateRecurringTransactionInput
  ) => Promise<string>;
  editRecurringTransaction: (
    recurringId: string,
    input: UpdateRecurringTransactionInput
  ) => Promise<void>;
  removeRecurringTransaction: (recurringId: string) => Promise<void>;
}

const FinanceDataContext = React.createContext<
  FinanceDataContextValue | undefined
>(undefined);

const EMPTY_ACCOUNTS: Account[] = [];
const EMPTY_CATEGORIES: Category[] = [];
const EMPTY_TRANSACTIONS: Transaction[] = [];
const EMPTY_BUDGETS: Budget[] = [];
const EMPTY_GOALS: SavingsGoal[] = [];
const EMPTY_RECURRING: RecurringTransaction[] = [];


function extractErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    const lower = parsed.error?.toLowerCase() ?? '';
    if (
      lower.includes('the client is offline') ||
      lower.includes('unavailable')
    ) {
      return getFirestoreOfflineMessage();
    }
    if (parsed.error) return parsed.error;
  } catch {
    const lower = raw.toLowerCase();
    if (
      lower.includes('the client is offline') ||
      lower.includes('unavailable')
    ) {
      return getFirestoreOfflineMessage();
    }
  }
  return raw || 'Unable to load financial data.';
}

export function FinanceDataProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const {
    user,
    emailVerified,
    profile,
    authReady,
    profileLoading,
    profileError,
  } = useAuth();
  const uid = user?.uid ?? null;
  const canPersist = Boolean(authReady && uid && emailVerified);
  const baseCurrency: SupportedCurrency = profile?.currency || DEFAULT_CURRENCY;

  const [accounts, setAccounts] = React.useState<Account[]>([]);
  const [categories, setCategories] = React.useState<Category[]>([]);
  const [transactions, setTransactions] = React.useState<Transaction[]>([]);
  const [budgets, setBudgets] = React.useState<Budget[]>([]);
  const [savingsGoals, setSavingsGoals] = React.useState<SavingsGoal[]>([]);
  const [recurringTransactions, setRecurringTransactions] = React.useState<
    RecurringTransaction[]
  >([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const loadedUidRef = React.useRef<string | null>(null);

  const loadAll = React.useCallback(
    async (targetUid: string, force = false) => {
      if (!force && loadedUidRef.current === targetUid) return;
      setLoading(true);
      setError(null);
      try {
        const [
          nextAccounts,
          nextCategories,
          nextTransactions,
          nextBudgets,
          nextGoals,
          nextRecurring,
        ] = await Promise.all([
          listAccounts(100),
          listCategories(100),
          listTransactions(100),
          listBudgets(100),
          listSavingsGoals(100),
          listRecurringTransactions(100),
        ]);
        setAccounts(nextAccounts);
        setCategories(nextCategories);
        setTransactions(nextTransactions);
        setBudgets(nextBudgets);
        setSavingsGoals(nextGoals);
        setRecurringTransactions(nextRecurring);
        loadedUidRef.current = targetUid;
      } catch (err) {
        setError(extractErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    []
  );

  React.useEffect(() => {
    if (!authReady) return;
    if (!uid || !emailVerified) {
      loadedUidRef.current = null;
      return;
    }
    // Wait until the user profile doc is loaded/created before querying subcollections;
    // avoids racing createUserProfile and prevents 6 cascading errors if users/{uid} fails.
    if (profileLoading || profileError || !profile) {
      return;
    }
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) {
        void loadAll(uid);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [authReady, uid, emailVerified, profileLoading, profileError, profile, loadAll]);

  const refreshAll = React.useCallback(async () => {
    if (!uid || !emailVerified) return;
    await loadAll(uid, true);
  }, [emailVerified, loadAll, uid]);

  const addAccount = React.useCallback(
    async (input: CreateAccountInput) => {
      const id = await createAccount(input);
      if (uid) await loadAll(uid, true);
      return id;
    },
    [loadAll, uid]
  );

  const editAccount = React.useCallback(
    async (
      accountId: string,
      input: Pick<UpdateAccountInput, 'name' | 'type' | 'institution' | 'currency'>
    ) => {
      await updateAccountMetadata(accountId, input);
      setAccounts((prev) =>
        prev.map((item) =>
          item.id === accountId
            ? {
                ...item,
                name: input.name?.trim() ?? item.name,
                type: input.type ?? item.type,
                institution:
                  input.institution !== undefined
                    ? input.institution.trim() || undefined
                    : item.institution,
                currency: input.currency ?? item.currency,
              }
            : item
        )
      );
    },
    []
  );

  const setBalance = React.useCallback(
    async (accountId: string, balance: number) => {
      await updateAccountBalance(accountId, balance);
      setAccounts((prev) =>
        prev.map((item) =>
          item.id === accountId ? { ...item, balance } : item
        )
      );
    },
    []
  );

  const toggleArchiveAccount = React.useCallback(
    async (accountId: string, isArchived: boolean) => {
      await setAccountArchived(accountId, isArchived);
      setAccounts((prev) =>
        prev.map((item) =>
          item.id === accountId ? { ...item, isArchived } : item
        )
      );
    },
    []
  );

  const removeAccount = React.useCallback(async (accountId: string) => {
    await deleteAccount(accountId);
    setAccounts((prev) => prev.filter((item) => item.id !== accountId));
  }, []);

  const addCategory = React.useCallback(
    async (input: CreateCategoryInput) => {
      const id = await createCategory(input);
      if (uid) {
        const next = await listCategories(100);
        setCategories(next);
      }
      return id;
    },
    [uid]
  );

  const seedStarterCategories = React.useCallback(async () => {
    const count = await createStarterCategories();
    const next = await listCategories(100);
    setCategories(next);
    return count;
  }, []);

  const removeCategory = React.useCallback(async (categoryId: string) => {
    await deleteCategory(categoryId);
    setCategories((prev) => prev.filter((item) => item.id !== categoryId));
  }, []);

  const refreshLedgerAndAccounts = React.useCallback(async () => {
    const [nextTransactions, nextAccounts] = await Promise.all([
      listTransactions(100),
      listAccounts(100),
    ]);
    setTransactions(nextTransactions);
    setAccounts(nextAccounts);
  }, []);

  const addTransaction = React.useCallback(
    async (input: CreateTransactionInput) => {
      const id = await createTransaction(input);
      await refreshLedgerAndAccounts();
      return id;
    },
    [refreshLedgerAndAccounts]
  );

  const editTransaction = React.useCallback(
    async (transactionId: string, input: UpdateTransactionInput) => {
      await updateTransaction(transactionId, input);
      await refreshLedgerAndAccounts();
    },
    [refreshLedgerAndAccounts]
  );

  const removeTransaction = React.useCallback(
    async (transactionId: string) => {
      await deleteTransaction(transactionId);
      await refreshLedgerAndAccounts();
    },
    [refreshLedgerAndAccounts]
  );

  const addBudget = React.useCallback(async (input: CreateBudgetInput) => {
    const id = await createBudget(input);
    const next = await listBudgets(100);
    setBudgets(next);
    return id;
  }, []);

  const editBudget = React.useCallback(
    async (budgetId: string, input: UpdateBudgetInput) => {
      await updateBudget(budgetId, input);
      const next = await listBudgets(100);
      setBudgets(next);
    },
    []
  );

  const removeBudget = React.useCallback(async (budgetId: string) => {
    await deleteBudget(budgetId);
    setBudgets((prev) => prev.filter((item) => item.id !== budgetId));
  }, []);

  const addSavingsGoal = React.useCallback(
    async (input: CreateSavingsGoalInput) => {
      const id = await createSavingsGoal(input);
      const next = await listSavingsGoals(100);
      setSavingsGoals(next);
      return id;
    },
    []
  );

  const editSavingsGoal = React.useCallback(
    async (goalId: string, input: UpdateSavingsGoalInput) => {
      await updateSavingsGoal(goalId, input);
      const next = await listSavingsGoals(100);
      setSavingsGoals(next);
    },
    []
  );

  const removeSavingsGoal = React.useCallback(async (goalId: string) => {
    await deleteSavingsGoal(goalId);
    setSavingsGoals((prev) => prev.filter((item) => item.id !== goalId));
  }, []);

  const addRecurringTransaction = React.useCallback(
    async (input: CreateRecurringTransactionInput) => {
      const id = await createRecurringTransaction(input);
      const next = await listRecurringTransactions(100);
      setRecurringTransactions(next);
      return id;
    },
    []
  );

  const editRecurringTransaction = React.useCallback(
    async (recurringId: string, input: UpdateRecurringTransactionInput) => {
      await updateRecurringTransaction(recurringId, input);
      const next = await listRecurringTransactions(100);
      setRecurringTransactions(next);
    },
    []
  );

  const removeRecurringTransaction = React.useCallback(
    async (recurringId: string) => {
      await deleteRecurringTransaction(recurringId);
      setRecurringTransactions((prev) =>
        prev.filter((item) => item.id !== recurringId)
      );
    },
    []
  );

  const visibleAccounts = canPersist ? accounts : EMPTY_ACCOUNTS;
  const visibleCategories = canPersist ? categories : EMPTY_CATEGORIES;
  const visibleTransactions = canPersist ? transactions : EMPTY_TRANSACTIONS;
  const visibleBudgets = canPersist ? budgets : EMPTY_BUDGETS;
  const visibleGoals = canPersist ? savingsGoals : EMPTY_GOALS;
  const visibleRecurring = canPersist ? recurringTransactions : EMPTY_RECURRING;
  const visibleLoading = canPersist ? loading : false;
  const visibleError = canPersist ? (error ?? profileError) : null;

  const value = React.useMemo<FinanceDataContextValue>(
    () => ({
      accounts: visibleAccounts,
      categories: visibleCategories,
      transactions: visibleTransactions,
      budgets: visibleBudgets,
      savingsGoals: visibleGoals,
      recurringTransactions: visibleRecurring,
      baseCurrency,
      loading: visibleLoading,
      error: visibleError,
      canPersist,
      refreshAll,
      addAccount,
      editAccount,
      setBalance,
      toggleArchiveAccount,
      removeAccount,
      addCategory,
      seedStarterCategories,
      removeCategory,
      addTransaction,
      editTransaction,
      removeTransaction,
      addBudget,
      editBudget,
      removeBudget,
      addSavingsGoal,
      editSavingsGoal,
      removeSavingsGoal,
      addRecurringTransaction,
      editRecurringTransaction,
      removeRecurringTransaction,
    }),
    [
      visibleAccounts,
      visibleCategories,
      visibleTransactions,
      visibleBudgets,
      visibleGoals,
      visibleRecurring,
      baseCurrency,
      visibleLoading,
      visibleError,
      canPersist,
      refreshAll,
      addAccount,
      editAccount,
      setBalance,
      toggleArchiveAccount,
      removeAccount,
      addCategory,
      seedStarterCategories,
      removeCategory,
      addTransaction,
      editTransaction,
      removeTransaction,
      addBudget,
      editBudget,
      removeBudget,
      addSavingsGoal,
      editSavingsGoal,
      removeSavingsGoal,
      addRecurringTransaction,
      editRecurringTransaction,
      removeRecurringTransaction,
    ]
  );

  return (
    <FinanceDataContext.Provider value={value}>
      {children}
    </FinanceDataContext.Provider>
  );
}

export function useFinanceData(): FinanceDataContextValue {
  const ctx = React.useContext(FinanceDataContext);
  if (!ctx) {
    throw new Error('useFinance must be used within a FinanceDataProvider.');
  }
  return ctx;
}
