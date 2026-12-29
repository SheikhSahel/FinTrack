'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Pencil,
  PieChart,
  Plus,
  RefreshCw,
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
  formatCurrency,
  formatMonthLabel,
  getCurrentMonthKey,
} from '@/lib/format';
import { analyzeCurrencies } from '@/lib/finance/currency';
import { buildBudgetPerformance } from '@/lib/finance/engine';
import {
  BUDGET_PERIODS,
  CURRENCY_LABELS,
  SUPPORTED_CURRENCIES,
  createBudgetSchema,
} from '@/lib/validation';
import type { Budget, BudgetPeriod, SupportedCurrency } from '@/types';

function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!Number.isFinite(y) || !Number.isFinite(m)) return getCurrentMonthKey();
  const next = new Date(y, m - 1 + deltaMonths, 1);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
}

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

export function BudgetsView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const openFromQuery = searchParams.get('action') === 'new';
  const focusBudgetId = searchParams.get('focus');

  const {
    categories,
    transactions,
    budgets,
    baseCurrency,
    loading,
    error,
    canPersist,
    refreshAll,
    addBudget,
    editBudget,
    removeBudget,
    seedStarterCategories,
  } = useFinance();
  const { toast } = useToast();

  const currentMonthKey = getCurrentMonthKey();
  const [selectedMonth, setSelectedMonth] = React.useState(currentMonthKey);

  // Dialog states
  const [createOpenManual, setCreateOpenManual] = React.useState(false);
  const [editingBudget, setEditingBudget] = React.useState<Budget | null>(null);
  const [deletingBudget, setDeletingBudget] = React.useState<Budget | null>(null);

  // Form state
  const [bName, setBName] = React.useState('');
  const [bCategoryId, setBCategoryId] = React.useState('');
  const [bLimit, setBLimit] = React.useState('');
  const [draftBCurrency, setDraftBCurrency] =
    React.useState<SupportedCurrency | null>(null);
  const bCurrency: SupportedCurrency = draftBCurrency ?? baseCurrency;
  const [bPeriod, setBPeriod] = React.useState<BudgetPeriod>('monthly');
  const [bMonthKey, setBMonthKey] = React.useState(selectedMonth);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [seedingCats, setSeedingCats] = React.useState(false);

  const modalOpen = createOpenManual || openFromQuery || Boolean(editingBudget);

  const expenseCategories = React.useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories]
  );
  const availableCategories =
    expenseCategories.length > 0 ? expenseCategories : categories;
  const resolvedCategoryId = bCategoryId || availableCategories[0]?.id || '';

  const categoryMap = React.useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const monthBudgets = React.useMemo(
    () =>
      buildBudgetPerformance(budgets, transactions, categories, selectedMonth),
    [budgets, selectedMonth, transactions, categories]
  );

  const budgetCurrencyAnalysis = React.useMemo(
    () =>
      analyzeCurrencies(
        monthBudgets.map((item) => item.budget),
        baseCurrency,
        baseCurrency
      ),
    [monthBudgets, baseCurrency]
  );

  const summary = React.useMemo(() => {
    const baseItems = monthBudgets.filter(
      (item) => item.budget.currency === baseCurrency
    );
    const totalLimit = baseItems.reduce(
      (sum, item) => sum + item.budget.limitAmount,
      0
    );
    const totalSpent = baseItems.reduce((sum, item) => sum + item.spent, 0);
    const remaining = totalLimit - totalSpent;
    const pct = totalLimit > 0 ? (totalSpent / totalLimit) * 100 : 0;
    const excludedCount = monthBudgets.length - baseItems.length;
    return { totalLimit, totalSpent, remaining, pct, excludedCount };
  }, [monthBudgets, baseCurrency]);

  const openCreateModal = () => {
    setEditingBudget(null);
    setBName('');
    setBCategoryId('');
    setBLimit('');
    setDraftBCurrency(null);
    setBPeriod('monthly');
    setBMonthKey(selectedMonth);
    setFormError(null);
    setCreateOpenManual(true);
  };

  const openEditModal = (budget: Budget) => {
    setCreateOpenManual(false);
    setEditingBudget(budget);
    setBName(budget.name);
    setBCategoryId(budget.categoryId);
    setBLimit(String(budget.limitAmount));
    setDraftBCurrency(budget.currency);
    setBPeriod(budget.period);
    setBMonthKey(budget.monthKey);
    setFormError(null);
  };

  const closeModal = () => {
    setCreateOpenManual(false);
    setEditingBudget(null);
    setDraftBCurrency(null);
    setFormError(null);
    if (openFromQuery) {
      router.replace('/budgets', { scroll: false });
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    if (categories.length === 0) {
      setFormError('Add at least one expense category before creating a budget.');
      return;
    }

    const parsed = createBudgetSchema.safeParse({
      categoryId: resolvedCategoryId,
      name: bName,
      limitAmount: Number(bLimit),
      currency: bCurrency,
      period: bPeriod,
      monthKey: bMonthKey,
    });

    if (!parsed.success) {
      setFormError(
        parsed.error.issues[0]?.message ?? 'Please check budget details.'
      );
      return;
    }

    setSubmitting(true);
    try {
      if (editingBudget) {
        await editBudget(editingBudget.id, parsed.data);
        toast({
          variant: 'success',
          title: 'Budget updated',
          description: `Saved changes to ${parsed.data.name}.`,
        });
      } else {
        await addBudget(parsed.data);
        toast({
          variant: 'success',
          title: 'Budget created',
          description: `${parsed.data.name} set for ${formatMonthLabel(parsed.data.monthKey)}.`,
        });
      }
      setSelectedMonth(parsed.data.monthKey);
      closeModal();
    } catch (err) {
      setFormError(extractActionError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingBudget) return;
    setSubmitting(true);
    try {
      await removeBudget(deletingBudget.id);
      toast({
        variant: 'success',
        title: 'Budget deleted',
        description: `Removed ${deletingBudget.name}.`,
      });
      setDeletingBudget(null);
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Could not delete budget',
        description: extractActionError(err),
      });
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
        title: 'Could not create categories',
        description: extractActionError(err),
      });
    } finally {
      setSeedingCats(false);
    }
  };

  if (error) {
    return (
      <div className="space-y-6">
        <div className="space-y-1.5 border-b border-slate-200 pb-6 dark:border-slate-800">
          <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            Budgets
          </h1>
        </div>
        <ErrorState
          title="Unable to load budgets"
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
            Budgets
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Set monthly spending limits by category and track live utilization against your ledger.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => void refreshAll()}
            disabled={!canPersist || loading}
            aria-label="Refresh budgets"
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
            <span>Add budget</span>
          </Button>
        </div>
      </div>

      {/* Month Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-[#0F172A]">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSelectedMonth((prev) => shiftMonthKey(prev, -1))}
            aria-label="Previous month"
            className="h-9 w-9 p-0"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          <span className="min-w-28 text-center font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            {formatMonthLabel(selectedMonth)}
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSelectedMonth((prev) => shiftMonthKey(prev, 1))}
            aria-label="Next month"
            className="h-9 w-9 p-0"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        {selectedMonth !== currentMonthKey ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSelectedMonth(currentMonthKey)}
          >
            Jump to current month
          </Button>
        ) : null}
      </div>

      {/* Honest multi-currency isolation notice */}
      {budgetCurrencyAnalysis.isMixedCurrency && summary.excludedCount > 0 ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-amber-300/70 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Mixed currencies detected ({budgetCurrencyAnalysis.availableCurrencies.join(', ')}). Summary cards below only sum{' '}
            <strong className="font-semibold">{baseCurrency}</strong> budgets ({summary.excludedCount}{' '}
            {summary.excludedCount === 1 ? 'budget' : 'budgets'} in other currencies shown individually below).
          </span>
        </div>
      ) : null}

      {/* Summary KPI Row */}
      <section aria-label="Budget summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="space-y-1.5 p-5">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Total budgeted ({baseCurrency})
            </p>
            {loading ? (
              <LoadingSkeleton className="h-8 w-28" />
            ) : (
              <p className="font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
                {formatCurrency(summary.totalLimit, baseCurrency)}
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-1.5 p-5">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Total spent ({baseCurrency})
            </p>
            {loading ? (
              <LoadingSkeleton className="h-8 w-28" />
            ) : (
              <p className="font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
                {formatCurrency(summary.totalSpent, baseCurrency)}
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-1.5 p-5">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Remaining ({baseCurrency})
            </p>
            {loading ? (
              <LoadingSkeleton className="h-8 w-28" />
            ) : (
              <p
                className={`font-mono text-2xl font-semibold tracking-tight tabular-nums ${
                  summary.remaining >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                {formatCurrency(summary.remaining, baseCurrency)}
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-1.5 p-5">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Overall used
            </p>
            {loading ? (
              <LoadingSkeleton className="h-8 w-20" />
            ) : (
              <p className="font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
                {summary.totalLimit > 0 ? `${summary.pct.toFixed(0)}%` : '—'}
              </p>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Unverified email notice */}
      {!canPersist ? (
        <Card>
          <CardContent className="p-5 text-sm text-slate-600 dark:text-slate-400">
            Verify your email address above to create and track budgets in Cloud Firestore.
          </CardContent>
        </Card>
      ) : null}

      {/* Budget Cards Grid */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <LoadingSkeleton className="h-44 w-full" />
          <LoadingSkeleton className="h-44 w-full" />
          <LoadingSkeleton className="h-44 w-full" />
        </div>
      ) : monthBudgets.length === 0 ? (
        <EmptyState
          icon={<PieChart className="h-5 w-5" aria-hidden="true" />}
          title={`No budgets for ${formatMonthLabel(selectedMonth)}`}
          description="Define category spending targets to monitor your pace automatically as you log expenses."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {categories.length === 0 ? (
                <Button
                  variant="outline"
                  onClick={() => void handleSeedCategories()}
                  isLoading={seedingCats}
                  loadingText="Creating..."
                  disabled={!canPersist}
                >
                  Add starter categories
                </Button>
              ) : null}
              <Button
                variant="primary"
                onClick={openCreateModal}
                disabled={!canPersist}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create budget</span>
              </Button>
            </div>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {monthBudgets.map(({ budget, spent, remaining, percentUsed: pct, status }) => {
            const category = categoryMap.get(budget.categoryId);
            const barClass =
              status === 'over'
                ? 'bg-rose-500'
                : status === 'warning90'
                  ? 'bg-orange-500'
                  : status === 'warning75'
                    ? 'bg-amber-500'
                    : 'bg-emerald-500';
            const statusText =
              status === 'over'
                ? 'Over budget (>100%)'
                : status === 'warning90'
                  ? 'Critical (≥90%)'
                  : status === 'warning75'
                    ? 'Warning (≥75%)'
                    : 'On track';
            const StatusIcon =
              status === 'over'
                ? AlertCircle
                : status === 'warning90' || status === 'warning75'
                  ? AlertTriangle
                  : CheckCircle2;
            const statusColor =
              status === 'over'
                ? 'text-rose-700 dark:text-rose-400'
                : status === 'warning90'
                  ? 'text-orange-700 dark:text-orange-400'
                  : status === 'warning75'
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-emerald-700 dark:text-emerald-400';
            const isFocused = focusBudgetId === budget.id;

            return (
              <Card
                key={budget.id}
                className={`flex flex-col justify-between ${
                  isFocused ? 'ring-2 ring-emerald-500/60' : ''
                }`}
              >
                <CardContent className="space-y-4 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                        {budget.name}
                      </h2>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{
                            backgroundColor: category?.color ?? '#64748B',
                          }}
                          aria-hidden="true"
                        />
                        <span className="truncate">
                          {category?.name ?? 'Category'}
                        </span>
                        <span className="capitalize">· {budget.period}</span>
                      </p>
                    </div>
                    <span className={`inline-flex shrink-0 items-center gap-1 text-xs font-medium ${statusColor}`}>
                      <StatusIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{statusText}</span>
                    </span>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                        {formatCurrency(spent, budget.currency)}
                      </span>
                      <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        of {formatCurrency(budget.limitAmount, budget.currency)}
                      </span>
                    </div>

                    <div
                      role="progressbar"
                      aria-valuenow={Math.round(pct)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${budget.name} spending progress`}
                      className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
                    >
                      <div
                        className={`h-full rounded-full transition-[width] duration-300 ${barClass}`}
                        style={{ width: `${Math.min(pct, 100)}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                      <span className="font-mono tabular-nums">
                        {pct.toFixed(0)}% used
                      </span>
                      <span className="font-mono tabular-nums">
                        {remaining >= 0
                          ? `${formatCurrency(remaining, budget.currency)} left`
                          : `${formatCurrency(Math.abs(remaining), budget.currency)} over`}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-1.5 border-t border-slate-200/80 pt-3.5 dark:border-slate-800/80">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEditModal(budget)}
                      className="min-h-[36px]"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeletingBudget(budget)}
                      aria-label={`Delete ${budget.name}`}
                      className="min-h-[36px] min-w-[36px] text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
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

      {/* Create / Edit Budget Dialog */}
      <Dialog
        open={modalOpen}
        onClose={closeModal}
        title={editingBudget ? 'Edit budget' : 'Create budget'}
        description="Spending is automatically summed from matching expense transactions for the selected month."
      >
        {categories.length === 0 ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              You need at least one category before setting a spending limit.
            </p>
            <Button
              variant="primary"
              onClick={() => void handleSeedCategories()}
              isLoading={seedingCats}
              loadingText="Creating..."
            >
              Add starter categories
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Budget name"
              value={bName}
              onChange={(e) => setBName(e.target.value)}
              placeholder="e.g. Monthly Groceries, House Rent"
              maxLength={80}
              required
            />

            <Select
              label="Category"
              value={resolvedCategoryId}
              onChange={(e) => setBCategoryId(e.target.value)}
            >
              {availableCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </Select>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Spending limit"
                type="number"
                step="0.01"
                min="0.01"
                value={bLimit}
                onChange={(e) => setBLimit(e.target.value)}
                placeholder="5000.00"
                required
              />
              <Select
                label="Currency"
                value={bCurrency}
                onChange={(e) =>
                  setDraftBCurrency(e.target.value as SupportedCurrency)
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
              <Input
                label="Month"
                type="month"
                value={bMonthKey}
                onChange={(e) => setBMonthKey(e.target.value)}
                required
              />
              <Select
                label="Period"
                value={bPeriod}
                onChange={(e) => setBPeriod(e.target.value as BudgetPeriod)}
              >
                {BUDGET_PERIODS.map((p) => (
                  <option key={p} value={p} className="capitalize">
                    {p.charAt(0).toUpperCase() + p.slice(1)}
                  </option>
                ))}
              </Select>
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
              <Button variant="outline" onClick={closeModal} disabled={submitting}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                isLoading={submitting}
                loadingText={editingBudget ? 'Saving...' : 'Creating...'}
              >
                {editingBudget ? 'Save changes' : 'Create budget'}
              </Button>
            </div>
          </form>
        )}
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deletingBudget)}
        onClose={() => setDeletingBudget(null)}
        title="Delete budget?"
        description="Removing a budget does not delete any of your recorded transactions."
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setDeletingBudget(null)}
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
              Delete budget
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Are you sure you want to delete{' '}
          <span className="font-medium text-slate-900 dark:text-slate-100">
            {deletingBudget?.name}
          </span>
          ?
        </p>
      </Dialog>
    </div>
  );
}
