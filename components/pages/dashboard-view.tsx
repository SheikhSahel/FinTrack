'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Plus,
  RefreshCw,
} from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorState,
  LoadingSkeleton,
} from '@/components/ui';
import { CashFlowChart } from '@/components/dashboard/cash-flow-chart';
import { FinancialOverviewCards } from '@/components/dashboard/financial-overview-cards';
import {
  GoalsAndObligations,
  type GoalsAndObligationsHandle,
} from '@/components/dashboard/goals-and-obligations';
import { InsightsAndBudgets } from '@/components/dashboard/insights-and-budgets';
import { OnboardingChecklist } from '@/components/dashboard/onboarding-checklist';
import { SpendingBreakdownCard } from '@/components/dashboard/spending-breakdown-card';
import { useAuth } from '@/hooks/use-auth';
import { useFinance } from '@/hooks/use-finance';
import { useTheme } from '@/hooks/use-theme';
import { useToast } from '@/hooks/use-toast';
import { analyzeCurrencies, filterByCurrency } from '@/lib/finance/currency';
import {
  buildBudgetPerformance,
  buildCashFlowSeries,
  buildSavingsGoalsSummary,
  buildSpendingBreakdown,
  buildUpcomingObligations,
  calculateFinancialOverview,
  calculateMonthlyRecurringExpenses,
  generateFinancialInsights,
  getAllowedGranularities,
  getDefaultGranularity,
  getPeriodRanges,
} from '@/lib/finance/engine';
import {
  formatCurrency,
  formatShortDate,
  getCurrentMonthKey,
} from '@/lib/format';
import type {
  CashFlowGranularity,
  DashboardPeriod,
  SupportedCurrency,
} from '@/types';

const PERIOD_OPTIONS: readonly { value: DashboardPeriod; label: string }[] = [
  { value: '7d', label: '7D' },
  { value: '30d', label: '30D' },
  { value: '3m', label: '3M' },
  { value: '6m', label: '6M' },
  { value: '12m', label: '12M' },
];

export function DashboardView() {
  const { user, profile } = useAuth();
  const {
    accounts,
    categories,
    transactions,
    budgets,
    savingsGoals,
    recurringTransactions,
    baseCurrency,
    loading,
    error,
    canPersist,
    refreshAll,
    seedStarterCategories,
  } = useFinance();
  const { theme } = useTheme();
  const { toast } = useToast();

  // Global Dashboard Filters
  const [period, setPeriod] = React.useState<DashboardPeriod>('30d');
  const [selectedAccountId, setSelectedAccountId] = React.useState<string>('all');
  const [selectedCurrency, setSelectedCurrency] = React.useState<
    SupportedCurrency | 'all'
  >('all');
  const [granularityChoice, setGranularityChoice] =
    React.useState<CashFlowGranularity | null>(null);
  const [seeding, setSeeding] = React.useState(false);
  const goalsActionRef = React.useRef<GoalsAndObligationsHandle | null>(null);

  const currentMonthKey = getCurrentMonthKey();
  const isDark = theme === 'dark';

  const allowedGranularities = React.useMemo(
    () => getAllowedGranularities(period),
    [period]
  );
  const effectiveGranularity: CashFlowGranularity =
    granularityChoice && allowedGranularities.includes(granularityChoice)
      ? granularityChoice
      : getDefaultGranularity(period);

  const reportingCurrency: SupportedCurrency =
    selectedCurrency === 'all' ? baseCurrency : selectedCurrency;

  // Detect mixed currencies across user records (transparent, never invents fake FX rates)
  const currencyAnalysis = React.useMemo(
    () =>
      analyzeCurrencies(
        [
          ...accounts,
          ...transactions,
          ...budgets,
          ...savingsGoals,
          ...recurringTransactions,
        ],
        baseCurrency,
        selectedCurrency
      ),
    [
      accounts,
      transactions,
      budgets,
      savingsGoals,
      recurringTransactions,
      baseCurrency,
      selectedCurrency,
    ]
  );

  // Apply consistent Account & Currency filters across ALL dashboard calculations
  const filteredAccounts = React.useMemo(() => {
    const byAccount =
      selectedAccountId === 'all'
        ? accounts
        : accounts.filter((a) => a.id === selectedAccountId);
    return filterByCurrency(byAccount, selectedCurrency);
  }, [accounts, selectedAccountId, selectedCurrency]);

  const filteredTransactions = React.useMemo(() => {
    const byAccount =
      selectedAccountId === 'all'
        ? transactions
        : transactions.filter(
            (tx) =>
              tx.accountId === selectedAccountId ||
              tx.destinationAccountId === selectedAccountId
          );
    return filterByCurrency(byAccount, selectedCurrency);
  }, [transactions, selectedAccountId, selectedCurrency]);

  const filteredBudgets = React.useMemo(
    () => filterByCurrency(budgets, selectedCurrency),
    [budgets, selectedCurrency]
  );

  const filteredGoals = React.useMemo(
    () => filterByCurrency(savingsGoals, selectedCurrency),
    [savingsGoals, selectedCurrency]
  );

  const filteredRecurring = React.useMemo(() => {
    const byAccount =
      selectedAccountId === 'all'
        ? recurringTransactions
        : recurringTransactions.filter(
            (r) => !r.accountId || r.accountId === selectedAccountId
          );
    return filterByCurrency(byAccount, selectedCurrency);
  }, [recurringTransactions, selectedAccountId, selectedCurrency]);

  const { current: periodRange } = React.useMemo(
    () => getPeriodRanges(period),
    [period]
  );

  // Run reusable financial calculation engine
  const overview = React.useMemo(
    () =>
      calculateFinancialOverview(
        filteredAccounts,
        filteredTransactions,
        filteredGoals,
        period
      ),
    [filteredAccounts, filteredTransactions, filteredGoals, period]
  );

  const cashFlowSeries = React.useMemo(
    () =>
      buildCashFlowSeries(filteredTransactions, period, effectiveGranularity),
    [filteredTransactions, period, effectiveGranularity]
  );

  const spendingBreakdown = React.useMemo(
    () => buildSpendingBreakdown(filteredTransactions, categories, period),
    [filteredTransactions, categories, period]
  );

  const budgetPerformance = React.useMemo(
    () =>
      buildBudgetPerformance(
        filteredBudgets,
        filteredTransactions,
        categories,
        currentMonthKey
      ),
    [filteredBudgets, filteredTransactions, categories, currentMonthKey]
  );

  const goalsSummary = React.useMemo(
    () => buildSavingsGoalsSummary(filteredGoals),
    [filteredGoals]
  );

  const upcomingObligations = React.useMemo(
    () =>
      buildUpcomingObligations(
        filteredRecurring,
        filteredTransactions,
        categories,
        accounts
      ),
    [filteredRecurring, filteredTransactions, categories, accounts]
  );

  const monthlyRecurringExpenses = React.useMemo(
    () => calculateMonthlyRecurringExpenses(filteredRecurring),
    [filteredRecurring]
  );

  const insights = React.useMemo(
    () =>
      generateFinancialInsights({
        overview,
        spendingBreakdown,
        budgetPerformance,
        monthlyRecurringExpenses,
        hasTransactions: filteredTransactions.length > 0,
      }),
    [
      overview,
      spendingBreakdown,
      budgetPerformance,
      monthlyRecurringExpenses,
      filteredTransactions.length,
    ]
  );

  const categoryMap = React.useMemo(
    () => new Map(categories.map((cat) => [cat.id, cat])),
    [categories]
  );
  const accountMap = React.useMemo(
    () => new Map(accounts.map((acc) => [acc.id, acc])),
    [accounts]
  );

  const recentTransactions = React.useMemo(
    () => filteredTransactions.slice(0, 6),
    [filteredTransactions]
  );

  const firstName = (
    profile?.displayName ||
    user?.displayName ||
    user?.email?.split('@')[0] ||
    'there'
  ).split(' ')[0];

  const handleSeedCategories = async () => {
    setSeeding(true);
    try {
      const count = await seedStarterCategories();
      toast({
        variant: 'success',
        title: 'Starter categories created',
        description: `Added ${count} income and expense categories to your account.`,
      });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Could not create categories',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setSeeding(false);
    }
  };

  if (error) {
    return (
      <div className="space-y-6">
        <div className="space-y-1.5 border-b border-slate-200 pb-6 dark:border-slate-800">
          <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            Dashboard
          </h1>
        </div>
        <ErrorState
          title="Unable to load financial command centre"
          message={error}
          onRetry={() => void refreshAll()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between dark:border-slate-800">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
            Welcome back, {firstName}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {periodRange.label} · {overview.activeAccountsCount}{' '}
            {overview.activeAccountsCount === 1
              ? 'active account'
              : 'active accounts'}{' '}
            · {reportingCurrency}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="md"
            onClick={() => void refreshAll()}
            disabled={!canPersist || loading}
            aria-label="Refresh financial data"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          <Link href="/transactions?action=new">
            <Button variant="primary" size="md" disabled={!canPersist}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add transaction</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Global Dashboard Filter Bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Reporting period"
          className="inline-flex w-fit flex-wrap rounded-lg bg-slate-100 p-1 dark:bg-[#0B1220]"
        >
          {PERIOD_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={period === option.value}
              onClick={() => setPeriod(option.value)}
              className={`h-8 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                period === option.value
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter dashboard by account"
            value={selectedAccountId}
            onChange={(e) => setSelectedAccountId(e.target.value)}
            className="h-10 min-w-[140px] flex-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 focus:border-emerald-500 focus:outline-none sm:h-9 sm:flex-none dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-100"
          >
            <option value="all">All accounts</option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name}
                {acc.isArchived ? ' (Archived)' : ''}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter dashboard by currency"
            value={selectedCurrency}
            onChange={(e) =>
              setSelectedCurrency(e.target.value as SupportedCurrency | 'all')
            }
            className="h-10 min-w-[140px] flex-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 focus:border-emerald-500 focus:outline-none sm:h-9 sm:flex-none dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-100"
          >
            <option value="all">
              All currencies ({baseCurrency === 'BDT' ? '৳ BDT' : baseCurrency})
            </option>
            {currencyAnalysis.availableCurrencies.map((code) => (
              <option key={code} value={code}>
                {code === 'BDT' ? '৳ BDT — Bangladeshi Taka' : `${code} only`}
              </option>
            ))}
          </select>

          {selectedAccountId !== 'all' || selectedCurrency !== 'all' ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelectedAccountId('all');
                setSelectedCurrency('all');
              }}
            >
              Reset filters
            </Button>
          ) : null}
        </div>
      </div>

      {/* Honest multi-currency notice (no fabricated FX rates) */}
      {currencyAnalysis.isMixedCurrency && selectedCurrency === 'all' ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-amber-300/70 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Your records span multiple currencies (
            {currencyAnalysis.availableCurrencies.join(', ')}). Live FX
            conversion is not configured, so totals are summed in native units.
            Choose a specific currency above for exact single-currency figures.
          </span>
        </div>
      ) : null}

      {/* Smart first-time user onboarding checklist */}
      {canPersist && !loading && user?.uid ? (
        <OnboardingChecklist
          userId={user.uid}
          hasAccounts={accounts.length > 0}
          hasTransactions={transactions.length > 0}
          hasBudgets={budgets.length > 0}
          hasSavingsGoals={savingsGoals.length > 0}
          hasCategories={categories.length > 0}
          seedingCategories={seeding}
          onSeedCategories={() => void handleSeedCategories()}
          onAddSavingsGoal={() => goalsActionRef.current?.openNewGoal()}
        />
      ) : null}

      {/* Unverified email notice */}
      {!canPersist ? (
        <Card>
          <CardContent className="p-5 text-sm text-slate-600 dark:text-slate-400">
            Verify your email address above to load and manage your live
            financial data in Cloud Firestore.
          </CardContent>
        </Card>
      ) : null}

      {/* A. 6-Card Financial Overview */}
      <FinancialOverviewCards
        overview={overview}
        currency={reportingCurrency}
        periodLabel={periodRange.label}
        loading={loading}
      />

      {/* B & C. Cash Flow Analysis + Spending Breakdown */}
      <section
        aria-label="Analytics charts"
        className="grid gap-6 lg:grid-cols-[1.5fr_1fr]"
      >
        <CashFlowChart
          data={cashFlowSeries}
          currency={reportingCurrency}
          periodLabel={periodRange.label}
          granularity={effectiveGranularity}
          allowedGranularities={allowedGranularities}
          onGranularityChange={setGranularityChoice}
          isDark={isDark}
          loading={loading}
          hasTransactions={filteredTransactions.length > 0}
          error={error}
          canPersist={canPersist}
        />
        <SpendingBreakdownCard
          items={spendingBreakdown}
          currency={reportingCurrency}
          periodLabel={periodRange.label}
          isDark={isDark}
          loading={loading}
          error={error}
          canPersist={canPersist}
        />
      </section>

      {/* D & H. Budget Performance + Financial Insights */}
      <InsightsAndBudgets
        budgets={budgetPerformance}
        insights={insights}
        currentMonthKey={currentMonthKey}
        loading={loading}
      />

      {/* E & F. Savings Goals + Upcoming Financial Obligations */}
      <GoalsAndObligations
        goalsSummary={goalsSummary}
        obligations={upcomingObligations}
        monthlyRecurringTotal={monthlyRecurringExpenses}
        currency={reportingCurrency}
        loading={loading}
        canPersist={canPersist}
        actionRef={goalsActionRef}
      />

      {/* G. Recent Transactions */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
          <div className="space-y-1">
            <CardTitle>Recent transactions</CardTitle>
            <CardDescription>
              Latest ledger entries matching your active filters
            </CardDescription>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/transactions"
              className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-emerald-700 hover:text-emerald-600 dark:text-emerald-400 dark:hover:text-emerald-300"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-3 p-6">
              <LoadingSkeleton className="h-10 w-full" />
              <LoadingSkeleton className="h-10 w-full" />
              <LoadingSkeleton className="h-10 w-full" />
            </div>
          ) : recentTransactions.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                No transactions yet for these filters
              </p>
              <p className="max-w-sm text-xs text-slate-600 dark:text-slate-400">
                Log your first income, expense, or transfer — or adjust the account and currency filters above.
              </p>
              <Link href="/transactions?action=new" className="mt-2">
                <Button variant="outline" size="sm" disabled={!canPersist} className="min-h-[36px]">
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add transaction</span>
                </Button>
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
              {recentTransactions.map((tx) => {
                const category = categoryMap.get(tx.categoryId);
                const account = accountMap.get(tx.accountId);
                const isIncome = tx.type === 'income';
                const isTransfer = tx.type === 'transfer';
                const typeLabel = isIncome
                  ? 'Income'
                  : isTransfer
                    ? 'Transfer'
                    : 'Expense';
                const status = tx.status ?? 'completed';
                const statusNote =
                  status !== 'completed'
                    ? ` · ${status.charAt(0).toUpperCase() + status.slice(1)}`
                    : tx.isRefund
                      ? ' · Refund'
                      : '';

                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-6"
                  >
                    <div className="flex min-w-0 items-center gap-3">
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
                        <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                          {tx.description}
                        </p>
                        <p className="truncate text-xs text-slate-600 dark:text-slate-400">
                          <span>{typeLabel}</span> ·{' '}
                          {category?.name ?? 'Uncategorized'} ·{' '}
                          {isTransfer && tx.destinationAccountId
                            ? `${account?.name ?? 'Source'} → ${accountMap.get(tx.destinationAccountId)?.name ?? 'Destination'}`
                            : account?.name ?? 'Account'}{' '}
                          · {formatShortDate(tx.occurredAt)}
                          {statusNote}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 font-mono text-sm font-medium tabular-nums ${
                        status === 'cancelled'
                          ? 'text-slate-500 line-through dark:text-slate-400'
                          : isIncome
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : isTransfer
                              ? 'text-slate-600 dark:text-slate-300'
                              : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {isIncome ? '+' : isTransfer ? '' : '-'}
                      {formatCurrency(tx.amount, tx.currency)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
