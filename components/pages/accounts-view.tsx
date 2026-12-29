'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  CreditCard,
  Landmark,
  Pencil,
  PiggyBank,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
  TrendingUp,
  Wallet,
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
import { analyzeCurrencies, filterByCurrency } from '@/lib/finance/currency';
import { formatCurrency } from '@/lib/format';
import {
  ACCOUNT_TYPES,
  CURRENCY_LABELS,
  SUPPORTED_CURRENCIES,
  createAccountSchema,
} from '@/lib/validation';
import type { Account, AccountType, SupportedCurrency } from '@/types';

const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  checking: 'Bank Account / Checking',
  savings: 'Savings Account',
  credit: 'Credit Card',
  investment: 'Investment',
  cash: 'Cash',
  other: 'MFS / Other (bKash, Nagad, Rocket)',
};

const BD_INSTITUTION_PRESETS: ReadonlyArray<{
  label: string;
  institution: string;
  type: AccountType;
}> = [
  { label: 'bKash', institution: 'bKash', type: 'other' },
  { label: 'Nagad', institution: 'Nagad', type: 'other' },
  { label: 'Rocket', institution: 'Rocket', type: 'other' },
  { label: 'Upay', institution: 'Upay', type: 'other' },
  { label: 'BRAC Bank', institution: 'BRAC Bank', type: 'checking' },
  { label: 'City Bank', institution: 'City Bank', type: 'checking' },
  { label: 'DBBL', institution: 'Dutch-Bangla Bank', type: 'checking' },
  { label: 'Islami Bank', institution: 'Islami Bank Bangladesh', type: 'checking' },
  { label: 'Cash', institution: 'Cash Wallet', type: 'cash' },
];

const ACCOUNT_TYPE_ICONS: Record<AccountType, React.ElementType> = {
  checking: Landmark,
  savings: PiggyBank,
  credit: CreditCard,
  investment: TrendingUp,
  cash: Wallet,
  other: Wallet,
};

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

export function AccountsView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const openFromQuery = searchParams.get('action') === 'new';

  const {
    accounts,
    baseCurrency,
    loading,
    error,
    canPersist,
    refreshAll,
    addAccount,
    editAccount,
    setBalance,
    toggleArchiveAccount,
    removeAccount,
  } = useFinance();
  const { toast } = useToast();

  const [viewFilter, setViewFilter] = React.useState<'active' | 'archived'>('active');
  const [currencyFilter, setCurrencyFilter] = React.useState<SupportedCurrency | 'all'>('all');
  const [createOpenManual, setCreateOpenManual] = React.useState(false);
  const [editingAccount, setEditingAccount] = React.useState<Account | null>(null);
  const [balanceAccount, setBalanceAccount] = React.useState<Account | null>(null);
  const [deletingAccount, setDeletingAccount] = React.useState<Account | null>(null);

  // Create form state
  const [newName, setNewName] = React.useState('');
  const [newType, setNewType] = React.useState<AccountType>('checking');
  const [newInstitution, setNewInstitution] = React.useState('');
  const [newBalance, setNewBalance] = React.useState('0');
  const [draftNewCurrency, setDraftNewCurrency] =
    React.useState<SupportedCurrency | null>(null);
  const newCurrency: SupportedCurrency = draftNewCurrency ?? baseCurrency;
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  // Edit metadata form state
  const [editName, setEditName] = React.useState('');
  const [editType, setEditType] = React.useState<AccountType>('checking');
  const [editInstitution, setEditInstitution] = React.useState('');
  const [editCurrency, setEditCurrency] = React.useState<SupportedCurrency>(baseCurrency);
  const [editError, setEditError] = React.useState<string | null>(null);

  // Adjust balance form state
  const [nextBalance, setNextBalance] = React.useState('');
  const [balanceError, setBalanceError] = React.useState<string | null>(null);

  const createOpen = createOpenManual || openFromQuery;

  const activeAccounts = React.useMemo(
    () => accounts.filter((a) => !a.isArchived),
    [accounts]
  );
  const archivedAccounts = React.useMemo(
    () => accounts.filter((a) => a.isArchived),
    [accounts]
  );
  const currencyAnalysis = React.useMemo(
    () => analyzeCurrencies(activeAccounts, baseCurrency, currencyFilter),
    [activeAccounts, baseCurrency, currencyFilter]
  );

  const reportingCurrency: SupportedCurrency =
    currencyFilter === 'all' ? baseCurrency : currencyFilter;

  const visibleAccounts = React.useMemo(() => {
    const baseList = viewFilter === 'active' ? activeAccounts : archivedAccounts;
    return filterByCurrency(baseList, currencyFilter);
  }, [viewFilter, activeAccounts, archivedAccounts, currencyFilter]);

  const summary = React.useMemo(() => {
    const scopedAccounts = filterByCurrency(activeAccounts, reportingCurrency);
    let assets = 0;
    let liabilities = 0;
    for (const acc of scopedAccounts) {
      if (acc.balance >= 0) assets += acc.balance;
      else liabilities += Math.abs(acc.balance);
    }
    return {
      assets,
      liabilities,
      net: assets - liabilities,
      activeCount: scopedAccounts.length,
      excludedCount: activeAccounts.length - scopedAccounts.length,
    };
  }, [activeAccounts, reportingCurrency]);

  const closeCreateDialog = () => {
    setCreateOpenManual(false);
    setDraftNewCurrency(null);
    setFormError(null);
    if (openFromQuery) {
      router.replace('/accounts', { scroll: false });
    }
  };

  const openCreateDialog = () => {
    setNewName('');
    setNewType('checking');
    setNewInstitution('');
    setNewBalance('0');
    setDraftNewCurrency(null);
    setFormError(null);
    setCreateOpenManual(true);
  };

  const handleCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const parsedBalance = Number(newBalance);
    const parsed = createAccountSchema.safeParse({
      name: newName,
      type: newType,
      institution: newInstitution || undefined,
      balance: parsedBalance,
      currency: newCurrency,
    });

    if (!parsed.success) {
      setFormError(
        parsed.error.issues[0]?.message ?? 'Please check account details.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await addAccount(parsed.data);
      toast({
        variant: 'success',
        title: 'Account created',
        description: `${parsed.data.name} is ready in your ledger.`,
      });
      setNewName('');
      setNewInstitution('');
      setNewBalance('0');
      closeCreateDialog();
    } catch (err) {
      setFormError(extractActionError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const openEditDialog = (account: Account) => {
    setEditingAccount(account);
    setEditName(account.name);
    setEditType(account.type);
    setEditInstitution(account.institution ?? '');
    setEditCurrency(account.currency);
    setEditError(null);
  };

  const handleEdit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingAccount) return;
    setEditError(null);

    const trimmedName = editName.trim();
    if (!trimmedName || trimmedName.length > 80) {
      setEditError('Enter an account name between 1 and 80 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await editAccount(editingAccount.id, {
        name: trimmedName,
        type: editType,
        institution: editInstitution.trim(),
        currency: editCurrency,
      });
      toast({
        variant: 'success',
        title: 'Account updated',
        description: `Saved changes to ${trimmedName}.`,
      });
      setEditingAccount(null);
    } catch (err) {
      setEditError(extractActionError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const openBalanceDialog = (account: Account) => {
    setBalanceAccount(account);
    setNextBalance(String(account.balance));
    setBalanceError(null);
  };

  const handleAdjustBalance = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!balanceAccount) return;
    setBalanceError(null);

    const value = Number(nextBalance);
    if (!Number.isFinite(value) || value < -1_000_000_000 || value > 1_000_000_000) {
      setBalanceError('Enter a valid balance amount.');
      return;
    }

    setSubmitting(true);
    try {
      const rounded = Number(value.toFixed(2));
      await setBalance(balanceAccount.id, rounded);
      toast({
        variant: 'success',
        title: 'Balance updated',
        description: `${balanceAccount.name} is now ${formatCurrency(rounded, balanceAccount.currency)}.`,
      });
      setBalanceAccount(null);
    } catch (err) {
      setBalanceError(extractActionError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleArchive = async (account: Account) => {
    try {
      await toggleArchiveAccount(account.id, !account.isArchived);
      toast({
        variant: 'info',
        title: account.isArchived ? 'Account restored' : 'Account archived',
        description: account.isArchived
          ? `${account.name} is back in your active ledger.`
          : `${account.name} has been moved to archived accounts.`,
      });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Could not update account',
        description: extractActionError(err),
      });
    }
  };

  const handleDelete = async () => {
    if (!deletingAccount) return;
    setSubmitting(true);
    try {
      await removeAccount(deletingAccount.id);
      toast({
        variant: 'success',
        title: 'Account deleted',
        description: `${deletingAccount.name} was permanently removed.`,
      });
      setDeletingAccount(null);
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Could not delete account',
        description: extractActionError(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (error) {
    return (
      <div className="space-y-6">
        <div className="space-y-1.5 border-b border-slate-200 pb-6 dark:border-slate-800">
          <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            Accounts
          </h1>
        </div>
        <ErrorState
          title="Unable to load accounts"
          message={error}
          onRetry={() => void refreshAll()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between dark:border-slate-800">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
            Accounts
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Track bank accounts, savings, cards, cash, and mobile wallets (bKash, Nagad, Rocket) in one place.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => void refreshAll()}
            disabled={!canPersist || loading}
            aria-label="Refresh accounts"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          <Button
            variant="primary"
            onClick={openCreateDialog}
            disabled={!canPersist}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add account</span>
          </Button>
        </div>
      </div>

      {/* Honest multi-currency isolation notice */}
      {currencyAnalysis.isMixedCurrency && currencyFilter === 'all' ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-amber-300/70 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Mixed currencies detected ({currencyAnalysis.availableCurrencies.join(', ')}). Summary cards below only sum{' '}
            <strong className="font-semibold">{reportingCurrency}</strong> accounts ({summary.excludedCount}{' '}
            {summary.excludedCount === 1 ? 'account' : 'accounts'} in other currencies excluded) — select a currency below to inspect them separately.
          </span>
        </div>
      ) : null}

      {/* Summary KPI Row */}
      <section aria-label="Account summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="space-y-1.5 p-5">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Total assets ({reportingCurrency})
            </p>
            {loading ? (
              <LoadingSkeleton className="h-8 w-28" />
            ) : (
              <p className="font-mono text-2xl font-semibold tracking-tight text-emerald-700 tabular-nums dark:text-emerald-400">
                {formatCurrency(summary.assets, reportingCurrency)}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1.5 p-5">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Liabilities &amp; credit ({reportingCurrency})
            </p>
            {loading ? (
              <LoadingSkeleton className="h-8 w-28" />
            ) : (
              <p className="font-mono text-2xl font-semibold tracking-tight text-rose-700 tabular-nums dark:text-rose-400">
                {formatCurrency(summary.liabilities, reportingCurrency)}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1.5 p-5">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Net balance ({reportingCurrency})
            </p>
            {loading ? (
              <LoadingSkeleton className="h-8 w-28" />
            ) : (
              <p className="font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
                {formatCurrency(summary.net, reportingCurrency)}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1.5 p-5">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Active {reportingCurrency} accounts
            </p>
            {loading ? (
              <LoadingSkeleton className="h-8 w-16" />
            ) : (
              <p className="font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
                {summary.activeCount}
              </p>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Active / Archived Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Account visibility"
          className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-[#0B1220]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewFilter === 'active'}
            onClick={() => setViewFilter('active')}
            className={`h-8 rounded-md px-3.5 text-xs font-medium transition-colors cursor-pointer ${
              viewFilter === 'active'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            Active ({activeAccounts.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewFilter === 'archived'}
            onClick={() => setViewFilter('archived')}
            className={`h-8 rounded-md px-3.5 text-xs font-medium transition-colors cursor-pointer ${
              viewFilter === 'archived'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            Archived ({archivedAccounts.length})
          </button>
        </div>

        {currencyAnalysis.availableCurrencies.length > 1 ? (
          <select
            aria-label="Filter accounts by currency"
            value={currencyFilter}
            onChange={(e) =>
              setCurrencyFilter(e.target.value as SupportedCurrency | 'all')
            }
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 focus:border-emerald-500 focus:outline-none sm:h-9 dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-100"
          >
            <option value="all">All currencies</option>
            {currencyAnalysis.availableCurrencies.map((code) => (
              <option key={code} value={code}>
                {CURRENCY_LABELS[code]}
              </option>
            ))}
          </select>
        ) : null}
      </div>

      {/* Unverified email notice */}
      {!canPersist ? (
        <Card>
          <CardContent className="p-5 text-sm text-slate-600 dark:text-slate-400">
            Verify your email address above to add and manage accounts in Cloud Firestore.
          </CardContent>
        </Card>
      ) : null}

      {/* Account Grid */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <LoadingSkeleton className="h-44 w-full" />
          <LoadingSkeleton className="h-44 w-full" />
          <LoadingSkeleton className="h-44 w-full" />
        </div>
      ) : visibleAccounts.length === 0 ? (
        <EmptyState
          icon={<Wallet className="h-5 w-5" aria-hidden="true" />}
          title={
            viewFilter === 'active'
              ? 'No active accounts yet'
              : 'No archived accounts'
          }
          description={
            viewFilter === 'active'
              ? 'Add a bank account, cash wallet, card, or MFS wallet (bKash, Nagad, Rocket) to start tracking your balance.'
              : 'Accounts you archive are kept safely here without affecting your active balance totals.'
          }
          action={
            viewFilter === 'active' ? (
              <Button
                variant="primary"
                onClick={openCreateDialog}
                disabled={!canPersist}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add your first account</span>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleAccounts.map((account) => {
            const Icon = ACCOUNT_TYPE_ICONS[account.type] ?? Wallet;
            const negative = account.balance < 0;

            return (
              <Card
                key={account.id}
                className="flex flex-col justify-between transition-colors hover:border-slate-300 dark:hover:border-slate-700"
              >
                <CardContent className="space-y-5 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-emerald-700 dark:border-slate-800 dark:bg-[#0B1220] dark:text-emerald-400">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <h2 className="truncate font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                          {account.name}
                        </h2>
                        <p className="truncate text-xs text-slate-600 dark:text-slate-400">
                          {ACCOUNT_TYPE_LABELS[account.type]}
                          {account.institution ? ` · ${account.institution}` : ''}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Current balance · {account.currency}
                    </p>
                    <p
                      className={`font-mono text-2xl font-semibold tracking-tight tabular-nums ${
                        negative
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {formatCurrency(account.balance, account.currency)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-200/80 pt-4 dark:border-slate-800/80">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openBalanceDialog(account)}
                      className="min-h-[36px]"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Balance</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEditDialog(account)}
                      aria-label={`Edit ${account.name}`}
                      className="min-h-[36px]"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleToggleArchive(account)}
                      aria-label={
                        account.isArchived
                          ? `Restore ${account.name}`
                          : `Archive ${account.name}`
                      }
                      className="min-h-[36px] min-w-[36px]"
                    >
                      {account.isArchived ? (
                        <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeletingAccount(account)}
                      aria-label={`Delete ${account.name}`}
                      className="ml-auto min-h-[36px] min-w-[36px] text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Account Dialog */}
      <Dialog
        open={createOpen}
        onClose={closeCreateDialog}
        title="Add account"
        description="Create a new account to track balances and link transactions."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Quick presets (Bangladesh)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {BD_INSTITUTION_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setNewInstitution(preset.institution);
                    setNewType(preset.type);
                    if (!newName.trim()) {
                      setNewName(preset.label);
                    }
                  }}
                  className="rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-800 dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-300 dark:hover:border-emerald-500 dark:hover:bg-emerald-950/30 dark:hover:text-emerald-300 cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <Input
            label="Account name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="e.g. City Bank Salary, bKash Personal"
            maxLength={80}
            required
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Account type"
              value={newType}
              onChange={(e) => setNewType(e.target.value as AccountType)}
            >
              {ACCOUNT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {ACCOUNT_TYPE_LABELS[t]}
                </option>
              ))}
            </Select>
            <Select
              label="Currency"
              value={newCurrency}
              onChange={(e) => setDraftNewCurrency(e.target.value as SupportedCurrency)}
            >
              {SUPPORTED_CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {CURRENCY_LABELS[code]}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Institution (optional)"
              value={newInstitution}
              onChange={(e) => setNewInstitution(e.target.value)}
              placeholder="e.g. BRAC Bank, DBBL, bKash"
              maxLength={80}
            />
            <Input
              label="Current balance"
              type="number"
              step="0.01"
              value={newBalance}
              onChange={(e) => setNewBalance(e.target.value)}
              helperText="Use a negative value for credit balances."
              required
            />
          </div>

          {formError ? (
            <p role="alert" className="text-sm font-medium text-rose-600 dark:text-rose-400">
              {formError}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={closeCreateDialog} disabled={submitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={submitting}
              loadingText="Creating..."
            >
              Create account
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Edit Metadata Dialog */}
      <Dialog
        open={Boolean(editingAccount)}
        onClose={() => setEditingAccount(null)}
        title="Edit account details"
        description="Update the account label, type, institution, or currency."
      >
        <form onSubmit={handleEdit} className="space-y-4">
          <Input
            label="Account name"
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            maxLength={80}
            required
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Account type"
              value={editType}
              onChange={(e) => setEditType(e.target.value as AccountType)}
            >
              {ACCOUNT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {ACCOUNT_TYPE_LABELS[t]}
                </option>
              ))}
            </Select>
            <Select
              label="Currency"
              value={editCurrency}
              onChange={(e) => setEditCurrency(e.target.value as SupportedCurrency)}
            >
              {SUPPORTED_CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {CURRENCY_LABELS[code]}
                </option>
              ))}
            </Select>
          </div>
          <Input
            label="Institution (optional)"
            value={editInstitution}
            onChange={(e) => setEditInstitution(e.target.value)}
            maxLength={80}
          />
          {editError ? (
            <p role="alert" className="text-sm font-medium text-rose-600 dark:text-rose-400">
              {editError}
            </p>
          ) : null}
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button
              variant="outline"
              onClick={() => setEditingAccount(null)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={submitting}
              loadingText="Saving..."
            >
              Save changes
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Adjust Balance Dialog */}
      <Dialog
        open={Boolean(balanceAccount)}
        onClose={() => setBalanceAccount(null)}
        title="Adjust balance"
        description={
          balanceAccount
            ? `Set the reconciled balance for ${balanceAccount.name}.`
            : undefined
        }
      >
        <form onSubmit={handleAdjustBalance} className="space-y-4">
          <Input
            label={`New balance (${balanceAccount?.currency ?? baseCurrency})`}
            type="number"
            step="0.01"
            value={nextBalance}
            onChange={(e) => setNextBalance(e.target.value)}
            helperText="Use a negative number for amounts owed on credit cards."
            required
          />
          {balanceError ? (
            <p role="alert" className="text-sm font-medium text-rose-600 dark:text-rose-400">
              {balanceError}
            </p>
          ) : null}
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button
              variant="outline"
              onClick={() => setBalanceAccount(null)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={submitting}
              loadingText="Updating..."
            >
              Update balance
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deletingAccount)}
        onClose={() => setDeletingAccount(null)}
        title="Delete account?"
        description="This permanently removes the account record from Cloud Firestore. Archive it instead if you want to preserve history."
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setDeletingAccount(null)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => void handleDelete()}
              isLoading={submitting}
              loadingText="Deleting..."
            >
              Delete account
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Are you sure you want to delete{' '}
          <span className="font-medium text-slate-900 dark:text-slate-100">
            {deletingAccount?.name}
          </span>
          ?
        </p>
      </Dialog>
    </div>
  );
}
