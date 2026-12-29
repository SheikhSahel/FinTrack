'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpDown,
  ArrowUpRight,
  Download,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Tags,
  Trash2,
} from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  Dialog,
  EmptyState,
  ErrorState,
  Input,
  LoadingSkeleton,
  Select,
} from '@/components/ui';
import { useFinance } from '@/hooks/use-finance';
import { useToast } from '@/hooks/use-toast';
import {
  exportTransactionsToCsv,
  formatCurrency,
  formatDateInputValue,
  formatShortDate,
  timestampToDate,
} from '@/lib/format';
import { analyzeCurrencies, filterByCurrency } from '@/lib/finance/currency';
import {
  isCancelledTransaction,
  isCompletedTransaction,
  isScheduledTransaction,
} from '@/lib/finance/engine';
import {
  PAYMENT_METHODS,
  decodePaymentMethodNote,
  encodePaymentMethodNote,
  type PaymentMethod,
} from '@/lib/finance/payment-methods';
import {
  CATEGORY_TYPES,
  CURRENCY_LABELS,
  SUPPORTED_CURRENCIES,
  TRANSACTION_STATUSES,
  TRANSACTION_TYPES,
  createCategorySchema,
  createTransactionSchema,
} from '@/lib/validation';
import type {
  CategoryType,
  SupportedCurrency,
  Transaction,
  TransactionStatus,
  TransactionType,
} from '@/types';

const COLOR_SWATCHES = [
  '#10B981',
  '#14B8A6',
  '#3B82F6',
  '#6366F1',
  '#8B5CF6',
  '#EC4899',
  '#F43F5E',
  '#F97316',
  '#F59E0B',
  '#64748B',
] as const;

function extractActionError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed.error) return parsed.error;
  } catch {
    // Plain error message
  }
  return raw || 'Something went wrong. Please try again.';
}

export function TransactionsView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const openFromQuery = searchParams.get('action') === 'new';

  const {
    accounts,
    categories,
    transactions,
    baseCurrency,
    loading,
    error,
    canPersist,
    refreshAll,
    addTransaction,
    editTransaction,
    removeTransaction,
    addCategory,
    seedStarterCategories,
    removeCategory,
  } = useFinance();
  const { toast } = useToast();

  // Filter & sort state
  const [searchQuery, setSearchQuery] = React.useState('');
  const [typeFilter, setTypeFilter] = React.useState<'all' | TransactionType>('all');
  const [accountFilter, setAccountFilter] = React.useState<string>('all');
  const [categoryFilter, setCategoryFilter] = React.useState<string>('all');
  const [currencyFilter, setCurrencyFilter] = React.useState<SupportedCurrency | 'all'>('all');
  const [sortBy, setSortBy] = React.useState<'date' | 'amount'>('date');
  const [sortDir, setSortDir] = React.useState<'desc' | 'asc'>('desc');

  // Dialog states
  const [createOpenManual, setCreateOpenManual] = React.useState(false);
  const [editingTx, setEditingTx] = React.useState<Transaction | null>(null);
  const [deletingTx, setDeletingTx] = React.useState<Transaction | null>(null);
  const [categoriesOpen, setCategoriesOpen] = React.useState(false);

  // Transaction form state
  const [txType, setTxType] = React.useState<TransactionType>('expense');
  const [txAmount, setTxAmount] = React.useState('');
  const [draftTxCurrency, setDraftTxCurrency] =
    React.useState<SupportedCurrency | null>(null);
  const txCurrency: SupportedCurrency = draftTxCurrency ?? baseCurrency;
  const [txDescription, setTxDescription] = React.useState('');
  const [txPaymentMethod, setTxPaymentMethod] = React.useState<PaymentMethod | ''>('');
  const [txNotes, setTxNotes] = React.useState('');
  const [txAccountId, setTxAccountId] = React.useState('');
  const [txDestinationAccountId, setTxDestinationAccountId] = React.useState('');
  const [txCategoryId, setTxCategoryId] = React.useState('');
  const [txDate, setTxDate] = React.useState(() => formatDateInputValue(new Date()));
  const [txStatus, setTxStatus] = React.useState<TransactionStatus>('completed');
  const [txIsRefund, setTxIsRefund] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  // Category form state
  const [catName, setCatName] = React.useState('');
  const [catType, setCatType] = React.useState<CategoryType>('expense');
  const [catColor, setCatColor] = React.useState<string>(COLOR_SWATCHES[0]);
  const [catError, setCatError] = React.useState<string | null>(null);
  const [seedingCats, setSeedingCats] = React.useState(false);

  const txModalOpen = createOpenManual || openFromQuery || Boolean(editingTx);

  const accountMap = React.useMemo(
    () => new Map(accounts.map((a) => [a.id, a])),
    [accounts]
  );
  const categoryMap = React.useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const activeAccounts = React.useMemo(
    () => accounts.filter((a) => !a.isArchived),
    [accounts]
  );

  const defaultAccountId = activeAccounts[0]?.id ?? accounts[0]?.id ?? '';
  const defaultCategoryForType = React.useMemo(() => {
    const matching = categories.find((c) =>
      txType === 'income' ? c.type === 'income' : c.type === 'expense'
    );
    return matching?.id ?? categories[0]?.id ?? '';
  }, [categories, txType]);

  const resolvedAccountId = txAccountId || defaultAccountId;
  const sourceAccount = accountMap.get(resolvedAccountId);
  const destinationOptions = React.useMemo(
    () => accounts.filter((a) => a.id !== resolvedAccountId),
    [accounts, resolvedAccountId]
  );
  const defaultDestinationId = React.useMemo(() => {
    const sameCurrency = destinationOptions.find(
      (a) => !a.isArchived && a.currency === (sourceAccount?.currency ?? baseCurrency)
    );
    return (
      sameCurrency?.id ??
      destinationOptions.find((a) => !a.isArchived)?.id ??
      destinationOptions[0]?.id ??
      ''
    );
  }, [destinationOptions, sourceAccount, baseCurrency]);
  const resolvedDestinationAccountId =
    txDestinationAccountId && txDestinationAccountId !== resolvedAccountId
      ? txDestinationAccountId
      : defaultDestinationId;
  const resolvedCategoryId = txCategoryId || defaultCategoryForType;

  const currencyAnalysis = React.useMemo(
    () => analyzeCurrencies(transactions, baseCurrency, currencyFilter),
    [transactions, baseCurrency, currencyFilter]
  );

  const reportingCurrency: SupportedCurrency =
    currencyFilter === 'all' ? baseCurrency : currencyFilter;

  const filteredTransactions = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions
      .filter((tx) => {
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (currencyFilter !== 'all' && tx.currency !== currencyFilter) return false;
        if (
          accountFilter !== 'all' &&
          tx.accountId !== accountFilter &&
          tx.destinationAccountId !== accountFilter
        ) {
          return false;
        }
        if (categoryFilter !== 'all' && tx.categoryId !== categoryFilter) return false;
        if (q) {
          const desc = tx.description.toLowerCase();
          const notes = (tx.notes ?? '').toLowerCase();
          const accName = (accountMap.get(tx.accountId)?.name ?? '').toLowerCase();
          const destName = (
            tx.destinationAccountId
              ? accountMap.get(tx.destinationAccountId)?.name ?? ''
              : ''
          ).toLowerCase();
          const catNameVal = (categoryMap.get(tx.categoryId)?.name ?? '').toLowerCase();
          if (
            !desc.includes(q) &&
            !notes.includes(q) &&
            !accName.includes(q) &&
            !destName.includes(q) &&
            !catNameVal.includes(q)
          ) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => {
        const dir = sortDir === 'asc' ? 1 : -1;
        if (sortBy === 'amount') {
          return (a.amount - b.amount) * dir;
        }
        return (
          (timestampToDate(a.occurredAt).getTime() -
            timestampToDate(b.occurredAt).getTime()) *
          dir
        );
      });
  }, [
    transactions,
    typeFilter,
    currencyFilter,
    accountFilter,
    categoryFilter,
    searchQuery,
    sortBy,
    sortDir,
    accountMap,
    categoryMap,
  ]);

  const filteredTotals = React.useMemo(() => {
    const scoped = filterByCurrency(filteredTransactions, reportingCurrency);
    let rawInflow = 0;
    let rawOutflow = 0;
    for (const tx of scoped) {
      if (!isCompletedTransaction(tx) || tx.type === 'transfer') continue;
      if (tx.type === 'income') {
        rawInflow += tx.isRefund ? -tx.amount : tx.amount;
      } else if (tx.type === 'expense') {
        rawOutflow += tx.isRefund ? -tx.amount : tx.amount;
      }
    }
    const inflow = Math.max(0, rawInflow);
    const outflow = Math.max(0, rawOutflow);
    return {
      count: filteredTransactions.length,
      excludedCount: filteredTransactions.length - scoped.length,
      inflow,
      outflow,
      net: inflow - outflow,
    };
  }, [filteredTransactions, reportingCurrency]);

  const toggleSort = (column: 'date' | 'amount') => {
    if (sortBy === column) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(column);
      setSortDir('desc');
    }
  };

  const resetTxForm = () => {
    setTxType('expense');
    setTxAmount('');
    setDraftTxCurrency(null);
    setTxDescription('');
    setTxPaymentMethod('');
    setTxNotes('');
    setTxAccountId('');
    setTxDestinationAccountId('');
    setTxCategoryId('');
    setTxDate(formatDateInputValue(new Date()));
    setTxStatus('completed');
    setTxIsRefund(false);
    setFormError(null);
  };

  const openCreateModal = () => {
    setEditingTx(null);
    resetTxForm();
    setCreateOpenManual(true);
  };

  const openEditModal = (tx: Transaction) => {
    const decoded = decodePaymentMethodNote(tx.notes);
    setCreateOpenManual(false);
    setEditingTx(tx);
    setTxType(tx.type);
    setTxAmount(String(tx.amount));
    setDraftTxCurrency(tx.currency);
    setTxDescription(tx.description);
    setTxPaymentMethod(decoded.method);
    setTxNotes(decoded.note);
    setTxAccountId(tx.accountId);
    setTxDestinationAccountId(tx.destinationAccountId ?? '');
    setTxCategoryId(tx.categoryId);
    setTxDate(formatDateInputValue(timestampToDate(tx.occurredAt)));
    setTxStatus(tx.status ?? 'completed');
    setTxIsRefund(Boolean(tx.isRefund));
    setFormError(null);
  };

  const closeTxModal = () => {
    setCreateOpenManual(false);
    setEditingTx(null);
    setDraftTxCurrency(null);
    setFormError(null);
    if (openFromQuery) {
      router.replace('/transactions', { scroll: false });
    }
  };

  const handleSubmitTransaction = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    setFormError(null);

    if (accounts.length === 0) {
      setFormError('Create an account before recording a transaction.');
      return;
    }
    if (categories.length === 0) {
      setFormError('Create a category (or add starter categories) first.');
      return;
    }

    if (txType === 'transfer') {
      if (accounts.length < 2) {
        setFormError(
          'Create at least two accounts before recording a transfer.'
        );
        return;
      }
      const sourceAcc = accountMap.get(resolvedAccountId);
      const destAcc = accountMap.get(resolvedDestinationAccountId);
      if (sourceAcc && destAcc && sourceAcc.currency !== destAcc.currency) {
        setFormError(
          `Transfers currently require matching currencies (${sourceAcc.currency} and ${destAcc.currency} do not match).`
        );
        return;
      }
    }

    const effectiveCurrency =
      txType === 'transfer' && sourceAccount
        ? sourceAccount.currency
        : txCurrency;

    const occurredDate = new Date(`${txDate}T12:00:00`);
    const parsed = createTransactionSchema.safeParse({
      accountId: resolvedAccountId,
      destinationAccountId:
        txType === 'transfer' ? resolvedDestinationAccountId : undefined,
      categoryId: resolvedCategoryId,
      type: txType,
      amount: Number(txAmount),
      currency: effectiveCurrency,
      description: txDescription,
      notes: encodePaymentMethodNote(txPaymentMethod, txNotes),
      occurredAt: Number.isNaN(occurredDate.getTime()) ? new Date() : occurredDate,
      status: txStatus,
      isRefund: txType === 'transfer' ? false : txIsRefund,
    });

    if (!parsed.success) {
      setFormError(
        parsed.error.issues[0]?.message ?? 'Please check transaction details.'
      );
      return;
    }

    setSubmitting(true);
    try {
      if (editingTx) {
        await editTransaction(editingTx.id, {
          ...parsed.data,
          destinationAccountId:
            parsed.data.type === 'transfer'
              ? parsed.data.destinationAccountId
              : null,
        });
        toast({
          variant: 'success',
          title: 'Transaction updated',
          description: `Saved changes to ${parsed.data.description}.`,
        });
      } else {
        await addTransaction(parsed.data);
        toast({
          variant: 'success',
          title: 'Transaction recorded',
          description: `${parsed.data.description} · ${formatCurrency(parsed.data.amount, parsed.data.currency)}`,
        });
      }
      resetTxForm();
      closeTxModal();
    } catch (err) {
      setFormError(extractActionError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteTx = async () => {
    if (!deletingTx) return;
    setSubmitting(true);
    try {
      await removeTransaction(deletingTx.id);
      toast({
        variant: 'success',
        title: 'Transaction deleted',
        description: `Removed ${deletingTx.description}.`,
      });
      setDeletingTx(null);
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Could not delete transaction',
        description: extractActionError(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportCsv = () => {
    if (filteredTransactions.length === 0) {
      toast({
        variant: 'info',
        title: 'Nothing to export',
        description: 'No transactions match your current filters.',
      });
      return;
    }
    const accountNames = new Map(accounts.map((a) => [a.id, a.name]));
    const categoryNames = new Map(categories.map((c) => [c.id, c.name]));
    exportTransactionsToCsv(filteredTransactions, accountNames, categoryNames);
    toast({
      variant: 'success',
      title: 'CSV exported',
      description: `Downloaded ${filteredTransactions.length} transactions.`,
    });
  };

  const handleCreateCategory = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCatError(null);

    const parsed = createCategorySchema.safeParse({
      name: catName,
      type: catType,
      color: catColor,
      isDefault: false,
    });

    if (!parsed.success) {
      setCatError(parsed.error.issues[0]?.message ?? 'Enter a valid category name.');
      return;
    }

    setSubmitting(true);
    try {
      await addCategory(parsed.data);
      toast({
        variant: 'success',
        title: 'Category added',
        description: `${parsed.data.name} is ready to use.`,
      });
      setCatName('');
    } catch (err) {
      setCatError(extractActionError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSeedCategories = async () => {
    setSeedingCats(true);
    try {
      const count = await seedStarterCategories();
      toast({
        variant: 'success',
        title: 'Starter categories created',
        description: `Added ${count} income and expense categories.`,
      });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Could not add categories',
        description: extractActionError(err),
      });
    } finally {
      setSeedingCats(false);
    }
  };

  const handleDeleteCategory = async (id: string, name: string) => {
    try {
      await removeCategory(id);
      toast({
        variant: 'info',
        title: 'Category removed',
        description: `Deleted ${name}.`,
      });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Could not remove category',
        description: extractActionError(err),
      });
    }
  };

  if (error) {
    return (
      <div className="space-y-6">
        <div className="space-y-1.5 border-b border-slate-200 pb-6 dark:border-slate-800">
          <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            Transactions
          </h1>
        </div>
        <ErrorState
          title="Unable to load transactions"
          message={error}
          onRetry={() => void refreshAll()}
        />
      </div>
    );
  }

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    typeFilter !== 'all' ||
    currencyFilter !== 'all' ||
    accountFilter !== 'all' ||
    categoryFilter !== 'all';

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between dark:border-slate-800">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
            Transactions
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Search, filter, categorize, and export every income, expense, and transfer entry.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => setCategoriesOpen(true)}
            disabled={!canPersist}
          >
            <Tags className="h-4 w-4" aria-hidden="true" />
            <span>Categories</span>
          </Button>
          <Button
            variant="outline"
            onClick={handleExportCsv}
            disabled={loading || filteredTransactions.length === 0}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Export CSV</span>
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => void refreshAll()}
            disabled={!canPersist || loading}
            aria-label="Refresh transactions"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
          </Button>
          <Button
            variant="primary"
            onClick={openCreateModal}
            disabled={!canPersist}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add transaction</span>
          </Button>
        </div>
      </div>

      {/* Honest multi-currency isolation notice */}
      {currencyAnalysis.isMixedCurrency && currencyFilter === 'all' && filteredTotals.excludedCount > 0 ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-amber-300/70 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Mixed currencies detected ({currencyAnalysis.availableCurrencies.join(', ')}). Inflow, outflow, and net flow below sum{' '}
            <strong className="font-semibold">{reportingCurrency}</strong> entries only ({filteredTotals.excludedCount}{' '}
            {filteredTotals.excludedCount === 1 ? 'entry' : 'entries'} excluded). Select a currency filter below for exact per-currency totals.
          </span>
        </div>
      ) : null}

      {/* Filtered Summary Strip */}
      <section aria-label="Filtered totals" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="space-y-1 p-4">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Entries shown
            </p>
            <p className="font-mono text-xl font-semibold text-slate-900 tabular-nums dark:text-slate-100">
              {filteredTotals.count}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-1 p-4">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Inflow ({reportingCurrency})
            </p>
            <p className="font-mono text-xl font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
              +{formatCurrency(filteredTotals.inflow, reportingCurrency)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-1 p-4">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Outflow ({reportingCurrency})
            </p>
            <p className="font-mono text-xl font-semibold text-rose-700 tabular-nums dark:text-rose-400">
              -{formatCurrency(filteredTotals.outflow, reportingCurrency)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-1 p-4">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Net flow ({reportingCurrency})
            </p>
            <p
              className={`font-mono text-xl font-semibold tabular-nums ${
                filteredTotals.net >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-700 dark:text-rose-400'
              }`}
            >
              {formatCurrency(filteredTotals.net, reportingCurrency, { showSign: true })}
            </p>
          </CardContent>
        </Card>
      </section>

      {/* Filter Toolbar */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search description, category, account, or notes..."
              aria-label="Search transactions"
              className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-100 dark:placeholder:text-slate-400"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="tablist"
              aria-label="Transaction type"
              className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-[#0B1220]"
            >
              {(['all', ...TRANSACTION_TYPES] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  role="tab"
                  aria-selected={typeFilter === item}
                  onClick={() => setTypeFilter(item)}
                  className={`h-8 rounded-md px-2.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                    typeFilter === item
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter by account"
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value)}
              className="h-10 min-w-[130px] flex-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 focus:border-emerald-500 focus:outline-none sm:flex-none dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-100"
            >
              <option value="all">All accounts</option>
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-10 min-w-[130px] flex-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 focus:border-emerald-500 focus:outline-none sm:flex-none dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-100"
            >
              <option value="all">All categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            {currencyAnalysis.availableCurrencies.length > 1 ? (
              <select
                aria-label="Filter by currency"
                value={currencyFilter}
                onChange={(e) =>
                  setCurrencyFilter(e.target.value as SupportedCurrency | 'all')
                }
                className="h-10 min-w-[120px] flex-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 focus:border-emerald-500 focus:outline-none sm:flex-none dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-100"
              >
                <option value="all">All currencies</option>
                {currencyAnalysis.availableCurrencies.map((code) => (
                  <option key={code} value={code}>
                    {CURRENCY_LABELS[code]}
                  </option>
                ))}
              </select>
            ) : null}

            {hasActiveFilters ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchQuery('');
                  setTypeFilter('all');
                  setCurrencyFilter('all');
                  setAccountFilter('all');
                  setCategoryFilter('all');
                }}
              >
                Clear
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {/* Unverified email notice */}
      {!canPersist ? (
        <Card>
          <CardContent className="p-5 text-sm text-slate-600 dark:text-slate-400">
            Verify your email address above to record and manage transactions in Cloud Firestore.
          </CardContent>
        </Card>
      ) : null}

      {/* Ledger List / Table */}
      {loading ? (
        <Card>
          <CardContent className="space-y-3 p-6">
            <LoadingSkeleton className="h-10 w-full" />
            <LoadingSkeleton className="h-10 w-full" />
            <LoadingSkeleton className="h-10 w-full" />
            <LoadingSkeleton className="h-10 w-full" />
          </CardContent>
        </Card>
      ) : filteredTransactions.length === 0 ? (
        <EmptyState
          icon={<ArrowUpDown className="h-5 w-5" aria-hidden="true" />}
          title={
            hasActiveFilters
              ? 'No matching transactions'
              : 'No transactions recorded yet'
          }
          description={
            hasActiveFilters
              ? 'Try widening your search query or clearing the active filters.'
              : 'Add your first income, expense, or transfer entry to populate your cash flow ledger.'
          }
          action={
            hasActiveFilters ? (
              <Button
                variant="outline"
                onClick={() => {
                  setSearchQuery('');
                  setTypeFilter('all');
                  setCurrencyFilter('all');
                  setAccountFilter('all');
                  setCategoryFilter('all');
                }}
              >
                Clear filters
              </Button>
            ) : (
              <Button
                variant="primary"
                onClick={openCreateModal}
                disabled={!canPersist}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add transaction</span>
              </Button>
            )
          }
        />
      ) : (
        <Card className="overflow-hidden">
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-[#0B1220] dark:text-slate-400">
                  <th className="px-5 py-3">Description</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Account</th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('date')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                    >
                      <span>Date</span>
                      <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('amount')}
                      className="inline-flex items-center justify-end gap-1 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                    >
                      <span>Amount</span>
                      <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
                {filteredTransactions.map((tx) => {
                  const category = categoryMap.get(tx.categoryId);
                  const account = accountMap.get(tx.accountId);
                  const isIncome = tx.type === 'income';
                  const isTransfer = tx.type === 'transfer';
                  const isCancelled = isCancelledTransaction(tx);
                  const isScheduled = isScheduledTransaction(tx);
                  const statusNote = isCancelled
                    ? ' · Cancelled'
                    : isScheduled
                      ? ' · Scheduled'
                      : '';
                  const refundNote = tx.isRefund && !isTransfer ? ' · Refund' : '';

                  return (
                    <tr
                      key={tx.id}
                      className={`transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/30 ${
                        isCancelled ? 'opacity-70' : ''
                      }`}
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                              isIncome
                                ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400'
                                : isTransfer
                                  ? 'bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                  : 'bg-rose-500/10 text-rose-700 dark:text-rose-400'
                            }`}
                            aria-hidden="true"
                          >
                            {isIncome ? (
                              <ArrowDownLeft className="h-4 w-4" />
                            ) : (
                              <ArrowUpRight className="h-4 w-4" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p
                              className={`truncate font-medium ${
                                isCancelled
                                  ? 'text-slate-600 line-through dark:text-slate-400'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {tx.description}
                              {statusNote || refundNote ? (
                                <span className="text-xs font-normal text-slate-600 dark:text-slate-400">
                                  {statusNote}
                                  {refundNote}
                                </span>
                              ) : null}
                            </p>
                            <p className="truncate text-xs text-slate-600 dark:text-slate-400">
                              <span>{isIncome ? 'Income' : isTransfer ? 'Transfer' : 'Expense'}</span>
                              {tx.notes ? ` · ${tx.notes}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-700 dark:text-slate-300">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{
                              backgroundColor: category?.color ?? '#64748B',
                            }}
                            aria-hidden="true"
                          />
                          <span>{category?.name ?? 'Uncategorized'}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-slate-700 dark:text-slate-300">
                        {isTransfer && tx.destinationAccountId ? (
                          <span>
                            {account?.name ?? 'Source'} →{' '}
                            {accountMap.get(tx.destinationAccountId)?.name ??
                              'Destination'}
                          </span>
                        ) : (
                          <span>
                            {account?.name ?? 'Account'}
                            {isTransfer ? (
                              <span className="text-xs text-slate-600 dark:text-slate-400">
                                {' '}
                                · Legacy transfer
                              </span>
                            ) : null}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-600 tabular-nums dark:text-slate-400">
                        {formatShortDate(tx.occurredAt)}
                      </td>
                      <td
                        className={`px-4 py-3.5 text-right font-mono font-medium whitespace-nowrap tabular-nums ${
                          isCancelled
                            ? 'text-slate-500 line-through dark:text-slate-400'
                            : isIncome
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : isTransfer
                                ? 'text-slate-700 dark:text-slate-300'
                                : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {isIncome ? '+' : isTransfer ? '' : tx.isRefund ? '+' : '-'}
                        {formatCurrency(tx.amount, tx.currency)}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditModal(tx)}
                            aria-label={`Edit ${tx.description}`}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeletingTx(tx)}
                            aria-label={`Delete ${tx.description}`}
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Cards */}
          <div className="divide-y divide-slate-200/80 md:hidden dark:divide-slate-800/80">
            {filteredTransactions.map((tx) => {
              const category = categoryMap.get(tx.categoryId);
              const account = accountMap.get(tx.accountId);
              const isIncome = tx.type === 'income';
              const isTransfer = tx.type === 'transfer';
              const isCancelled = isCancelledTransaction(tx);
              const isScheduled = isScheduledTransaction(tx);
              const statusNote = isCancelled
                ? ' · Cancelled'
                : isScheduled
                  ? ' · Scheduled'
                  : '';
              const refundNote = tx.isRefund && !isTransfer ? ' · Refund' : '';

              return (
                <div
                  key={tx.id}
                  className={`space-y-3 p-4 ${isCancelled ? 'opacity-65' : ''}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p
                        className={`truncate text-sm font-medium ${
                          isCancelled
                            ? 'text-slate-600 line-through dark:text-slate-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {tx.description}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        <span>{isIncome ? 'Income' : isTransfer ? 'Transfer' : 'Expense'}</span> ·{' '}
                        {category?.name ?? 'Uncategorized'} ·{' '}
                        {isTransfer && tx.destinationAccountId
                          ? `${account?.name ?? 'Source'} → ${accountMap.get(tx.destinationAccountId)?.name ?? 'Destination'}`
                          : `${account?.name ?? 'Account'}${isTransfer ? ' (Legacy transfer)' : ''}`}{' '}
                        · {formatShortDate(tx.occurredAt)}
                        {statusNote}
                        {refundNote}
                      </p>
                      {tx.notes ? (
                        <p className="mt-0.5 truncate text-xs text-slate-600 dark:text-slate-400">
                          {tx.notes}
                        </p>
                      ) : null}
                    </div>
                    <span
                      className={`shrink-0 font-mono text-sm font-semibold tabular-nums ${
                        isCancelled
                          ? 'text-slate-500 line-through dark:text-slate-400'
                          : isIncome
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : isTransfer
                              ? 'text-slate-700 dark:text-slate-300'
                              : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {isIncome ? '+' : isTransfer ? '' : tx.isRefund ? '+' : '-'}
                      {formatCurrency(tx.amount, tx.currency)}
                    </span>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openEditModal(tx)}
                      className="min-h-[36px]"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeletingTx(tx)}
                      className="min-h-[36px] text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Create / Edit Transaction Dialog */}
      <Dialog
        open={txModalOpen}
        onClose={closeTxModal}
        title={editingTx ? 'Edit transaction' : 'Add transaction'}
        description={
          editingTx
            ? 'Update transaction metadata, amount, or date.'
            : 'Income and expense entries automatically adjust your selected account balance.'
        }
      >
        {accounts.length === 0 || categories.length === 0 ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              To record transactions, you need at least one account and one category.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              {accounts.length === 0 ? (
                <Link href="/accounts?action=new">
                  <Button variant="primary">Create first account</Button>
                </Link>
              ) : null}
              {categories.length === 0 ? (
                <Button
                  variant="outline"
                  onClick={() => void handleSeedCategories()}
                  isLoading={seedingCats}
                  loadingText="Creating..."
                >
                  Add starter categories
                </Button>
              ) : null}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmitTransaction} className="space-y-4">
            <div
              role="radiogroup"
              aria-label="Transaction type"
              className="grid grid-cols-3 gap-1.5 rounded-lg bg-slate-100 p-1 dark:bg-[#0B1220]"
            >
              {TRANSACTION_TYPES.map((typeOption) => (
                <button
                  key={typeOption}
                  type="button"
                  role="radio"
                  aria-checked={txType === typeOption}
                  onClick={() => {
                    setTxType(typeOption);
                    setTxCategoryId('');
                    if (typeOption === 'transfer') {
                      setTxIsRefund(false);
                      if (sourceAccount) {
                        setDraftTxCurrency(sourceAccount.currency);
                      }
                    }
                  }}
                  className={`h-8 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer ${
                    txType === typeOption
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {typeOption}
                </button>
              ))}
            </div>

            <Input
              label="Description"
              value={txDescription}
              onChange={(e) => setTxDescription(e.target.value)}
              placeholder={
                txType === 'transfer'
                  ? 'e.g. City Bank to bKash transfer'
                  : 'e.g. Monthly salary, Shwapno groceries, bKash cash out'
              }
              maxLength={160}
              required
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Amount"
                type="number"
                step="0.01"
                min="0.01"
                value={txAmount}
                onChange={(e) => setTxAmount(e.target.value)}
                placeholder="0.00"
                required
              />
              <Select
                label="Currency"
                value={
                  txType === 'transfer' && sourceAccount
                    ? sourceAccount.currency
                    : txCurrency
                }
                disabled={txType === 'transfer'}
                onChange={(e) =>
                  setDraftTxCurrency(e.target.value as SupportedCurrency)
                }
              >
                {SUPPORTED_CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {CURRENCY_LABELS[code]}
                  </option>
                ))}
              </Select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label={txType === 'transfer' ? 'Source account' : 'Account'}
                value={resolvedAccountId}
                onChange={(e) => {
                  const nextSourceId = e.target.value;
                  setTxAccountId(nextSourceId);
                  if (txType === 'transfer') {
                    const nextAcc = accountMap.get(nextSourceId);
                    if (nextAcc) setDraftTxCurrency(nextAcc.currency);
                    if (txDestinationAccountId === nextSourceId) {
                      setTxDestinationAccountId('');
                    }
                  }
                }}
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({acc.currency})
                    {acc.isArchived ? ' · Archived' : ''}
                  </option>
                ))}
              </Select>
              {txType === 'transfer' ? (
                <Select
                  label="Destination account"
                  value={resolvedDestinationAccountId}
                  onChange={(e) => setTxDestinationAccountId(e.target.value)}
                  disabled={destinationOptions.length === 0}
                >
                  {destinationOptions.length === 0 ? (
                    <option value="">Add a second account</option>
                  ) : (
                    destinationOptions.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({acc.currency})
                        {acc.isArchived ? ' · Archived' : ''}
                      </option>
                    ))
                  )}
                </Select>
              ) : (
                <Select
                  label="Category"
                  value={resolvedCategoryId}
                  onChange={(e) => setTxCategoryId(e.target.value)}
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name} ({cat.type})
                    </option>
                  ))}
                </Select>
              )}
            </div>

            {txType === 'transfer' ? (
              <div className="space-y-2">
                <Select
                  label="Category"
                  value={resolvedCategoryId}
                  onChange={(e) => setTxCategoryId(e.target.value)}
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name} ({cat.type})
                    </option>
                  ))}
                </Select>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Transfers move balances atomically between same-currency accounts and are excluded from income, expenses, and net cash flow.
                </p>
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Date"
                type="date"
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                required
              />
              <Select
                label="Status"
                value={txStatus}
                onChange={(e) =>
                  setTxStatus(e.target.value as TransactionStatus)
                }
              >
                {TRANSACTION_STATUSES.map((statusOption) => (
                  <option key={statusOption} value={statusOption}>
                    {statusOption === 'completed'
                      ? 'Completed'
                      : statusOption === 'scheduled'
                        ? 'Scheduled'
                        : 'Cancelled'}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-3">
              <div className="grid gap-4 sm:grid-cols-2">
                <Select
                  label="Payment method (optional)"
                  value={txPaymentMethod}
                  onChange={(e) =>
                    setTxPaymentMethod(e.target.value as PaymentMethod | '')
                  }
                  helperText="Saved neatly inside notes."
                >
                  <option value="">Not specified</option>
                  {PAYMENT_METHODS.map((method) => (
                    <option key={method} value={method}>
                      {method}
                    </option>
                  ))}
                </Select>
                <Input
                  label="Notes (optional)"
                  value={txNotes}
                  onChange={(e) => setTxNotes(e.target.value)}
                  placeholder="Optional memo"
                  maxLength={460}
                />
              </div>
              {txType !== 'transfer' ? (
                <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={txIsRefund}
                    onChange={(e) => setTxIsRefund(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 accent-emerald-600 dark:border-slate-700"
                  />
                  <span>
                    Mark as refund (offsets{' '}
                    {txType === 'expense' ? 'expenses' : 'income'} in cash flow)
                  </span>
                </label>
              ) : null}
            </div>

            {formError ? (
              <p
                role="alert"
                className="text-sm font-medium text-rose-600 dark:text-rose-400"
              >
                {formError}
              </p>
            ) : null}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button variant="outline" onClick={closeTxModal} disabled={submitting}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                isLoading={submitting}
                loadingText={editingTx ? 'Saving...' : 'Adding...'}
              >
                {editingTx ? 'Save changes' : 'Add transaction'}
              </Button>
            </div>
          </form>
        )}
      </Dialog>

      {/* Categories Manager Dialog */}
      <Dialog
        open={categoriesOpen}
        onClose={() => setCategoriesOpen(false)}
        title="Manage categories"
        description="Organize your income and expense entries with custom categories and colors."
      >
        <div className="space-y-5">
          <form onSubmit={handleCreateCategory} className="space-y-3 border-b border-slate-200 pb-5 dark:border-slate-800">
            <div className="grid gap-3 sm:grid-cols-[1fr_130px]">
              <Input
                label="New category"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="e.g. Subscriptions"
                maxLength={60}
                required
              />
              <Select
                label="Type"
                value={catType}
                onChange={(e) => setCatType(e.target.value as CategoryType)}
              >
                {CATEGORY_TYPES.map((ct) => (
                  <option key={ct} value={ct}>
                    {ct === 'income' ? 'Income' : 'Expense'}
                  </option>
                ))}
              </Select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Category color">
                {COLOR_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    role="radio"
                    aria-checked={catColor === hex}
                    aria-label={`Color ${hex}`}
                    onClick={() => setCatColor(hex)}
                    className={`h-6 w-6 rounded-full cursor-pointer transition-transform ${
                      catColor === hex
                        ? 'scale-110 ring-2 ring-emerald-500 ring-offset-2 ring-offset-white dark:ring-offset-[#0F172A]'
                        : ''
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={submitting}
                loadingText="Adding..."
              >
                Add category
              </Button>
            </div>

            {catError ? (
              <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {catError}
              </p>
            ) : null}
          </form>

          {categories.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No categories created yet.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void handleSeedCategories()}
                isLoading={seedingCats}
                loadingText="Adding..."
              >
                Add 8 starter categories
              </Button>
            </div>
          ) : (
            <ul className="max-h-60 divide-y divide-slate-200/80 overflow-y-auto dark:divide-slate-800/80">
              {categories.map((cat) => (
                <li
                  key={cat.id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: cat.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {cat.name}
                    </span>
                    <span className="text-xs text-slate-500 capitalize dark:text-slate-400">
                      · {cat.type}
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void handleDeleteCategory(cat.id, cat.name)}
                    aria-label={`Delete category ${cat.name}`}
                    className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deletingTx)}
        onClose={() => setDeletingTx(null)}
        title="Delete transaction?"
        description="This removes the transaction from Cloud Firestore. Adjust your account balance manually if needed."
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setDeletingTx(null)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => void handleDeleteTx()}
              isLoading={submitting}
              loadingText="Deleting..."
            >
              Delete
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Remove{' '}
          <span className="font-medium text-slate-900 dark:text-slate-100">
            {deletingTx?.description}
          </span>{' '}
          (
          {deletingTx
            ? formatCurrency(deletingTx.amount, deletingTx.currency)
            : ''}
          )?
        </p>
      </Dialog>
    </div>
  );
}
