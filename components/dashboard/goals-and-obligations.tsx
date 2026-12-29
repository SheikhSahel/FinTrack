'use client';

import * as React from 'react';
import {
  CalendarClock,
  Pencil,
  PiggyBank,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  Input,
  LoadingSkeleton,
  Select,
} from '@/components/ui';
import type {
  SavingsGoalsSummary,
  UpcomingObligationItem,
} from '@/lib/finance/engine';
import {
  formatCurrency,
  formatDateInputValue,
  formatShortDate,
  timestampToDate,
} from '@/lib/format';
import { useFinance } from '@/hooks/use-finance';
import { useToast } from '@/hooks/use-toast';
import {
  createRecurringTransactionSchema,
  createSavingsGoalSchema,
  CURRENCY_LABELS,
  RECURRING_FREQUENCIES,
  RECURRING_FREQUENCY_LABELS,
  SUPPORTED_CURRENCIES,
} from '@/lib/validation';
import type {
  RecurringFrequency,
  RecurringTransaction,
  SavingsGoal,
  SupportedCurrency,
} from '@/types';

export interface GoalsAndObligationsHandle {
  openNewGoal: () => void;
}

interface GoalsAndObligationsProps {
  goalsSummary: SavingsGoalsSummary;
  obligations: UpcomingObligationItem[];
  monthlyRecurringTotal: number;
  currency: SupportedCurrency;
  loading: boolean;
  canPersist: boolean;
  actionRef?: React.Ref<GoalsAndObligationsHandle>;
}

function extractError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed.error) return parsed.error;
  } catch {
    // Plain error string
  }
  return raw || 'Unable to save changes. Please try again.';
}

export function GoalsAndObligations({
  goalsSummary,
  obligations,
  monthlyRecurringTotal,
  currency,
  loading,
  canPersist,
  actionRef,
}: GoalsAndObligationsProps) {
  const {
    accounts,
    categories,
    recurringTransactions,
    addSavingsGoal,
    editSavingsGoal,
    removeSavingsGoal,
    addRecurringTransaction,
    editRecurringTransaction,
    removeRecurringTransaction,
  } = useFinance();
  const { toast } = useToast();

  // Savings goal dialog state
  const [goalOpen, setGoalOpen] = React.useState(false);
  const [editingGoal, setEditingGoal] = React.useState<SavingsGoal | null>(null);
  const [gName, setGName] = React.useState('');
  const [gTarget, setGTarget] = React.useState('');
  const [gCurrent, setGCurrent] = React.useState('0');
  const [gCurrency, setGCurrency] = React.useState<SupportedCurrency>(currency);
  const [gTargetDate, setGTargetDate] = React.useState('');
  const [gError, setGError] = React.useState<string | null>(null);
  const [gSubmitting, setGSubmitting] = React.useState(false);
  const [deletingGoal, setDeletingGoal] = React.useState<SavingsGoal | null>(null);

  // Recurring dialog state
  const [recOpen, setRecOpen] = React.useState(false);
  const [editingRec, setEditingRec] = React.useState<RecurringTransaction | null>(null);
  const [rDesc, setRDesc] = React.useState('');
  const [rAmount, setRAmount] = React.useState('');
  const [rType, setRType] = React.useState<'income' | 'expense'>('expense');
  const [rCurrency, setRCurrency] = React.useState<SupportedCurrency>(currency);
  const [rCategoryId, setRCategoryId] = React.useState('');
  const [rAccountId, setRAccountId] = React.useState('');
  const [rFreq, setRFreq] = React.useState<RecurringFrequency>('monthly');
  const [rNextDue, setRNextDue] = React.useState(() =>
    formatDateInputValue(new Date())
  );
  const [rError, setRError] = React.useState<string | null>(null);
  const [rSubmitting, setRSubmitting] = React.useState(false);
  const [deletingRec, setDeletingRec] = React.useState<RecurringTransaction | null>(
    null
  );

  const openNewGoal = React.useCallback(() => {
    setEditingGoal(null);
    setGName('');
    setGTarget('');
    setGCurrent('0');
    setGCurrency(currency);
    setGTargetDate('');
    setGError(null);
    setGoalOpen(true);
  }, [currency]);

  React.useImperativeHandle(
    actionRef,
    () => ({
      openNewGoal: () => {
        if (canPersist) {
          openNewGoal();
        }
      },
    }),
    [canPersist, openNewGoal]
  );

  const openEditGoal = (goal: SavingsGoal) => {
    setEditingGoal(goal);
    setGName(goal.name);
    setGTarget(String(goal.targetAmount));
    setGCurrent(String(goal.currentAmount));
    setGCurrency(goal.currency);
    setGTargetDate(
      goal.targetDate ? formatDateInputValue(timestampToDate(goal.targetDate)) : ''
    );
    setGError(null);
    setGoalOpen(true);
  };

  const handleSaveGoal = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setGError(null);

    const parsedDate = gTargetDate ? new Date(`${gTargetDate}T12:00:00`) : undefined;
    const parsed = createSavingsGoalSchema.safeParse({
      name: gName,
      targetAmount: Number(gTarget),
      currentAmount: Number(gCurrent),
      currency: gCurrency,
      targetDate: parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate : undefined,
      isActive: true,
    });

    if (!parsed.success) {
      setGError(parsed.error.issues[0]?.message ?? 'Check savings goal details.');
      return;
    }

    setGSubmitting(true);
    try {
      if (editingGoal) {
        await editSavingsGoal(editingGoal.id, {
          name: parsed.data.name,
          targetAmount: parsed.data.targetAmount,
          currentAmount: parsed.data.currentAmount,
          currency: parsed.data.currency,
          targetDate: parsed.data.targetDate ?? null,
        });
        toast({ variant: 'success', title: 'Savings goal updated' });
      } else {
        await addSavingsGoal(parsed.data);
        toast({ variant: 'success', title: 'Savings goal created' });
      }
      setGoalOpen(false);
    } catch (err) {
      setGError(extractError(err));
    } finally {
      setGSubmitting(false);
    }
  };

  const handleDeleteGoal = async () => {
    if (!deletingGoal) return;
    setGSubmitting(true);
    try {
      await removeSavingsGoal(deletingGoal.id);
      toast({ variant: 'info', title: 'Savings goal deleted' });
      setDeletingGoal(null);
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Could not delete goal',
        description: extractError(err),
      });
    } finally {
      setGSubmitting(false);
    }
  };

  const openNewRec = () => {
    setEditingRec(null);
    setRDesc('');
    setRAmount('');
    setRType('expense');
    setRCurrency(currency);
    setRCategoryId(categories[0]?.id ?? '');
    setRAccountId('');
    setRFreq('monthly');
    setRNextDue(formatDateInputValue(new Date()));
    setRError(null);
    setRecOpen(true);
  };

  const openEditRec = (item: RecurringTransaction) => {
    setEditingRec(item);
    setRDesc(item.description);
    setRAmount(String(item.amount));
    setRType(item.type);
    setRCurrency(item.currency);
    setRCategoryId(item.categoryId);
    setRAccountId(item.accountId ?? '');
    setRFreq(item.frequency);
    setRNextDue(formatDateInputValue(timestampToDate(item.nextDueDate)));
    setRError(null);
    setRecOpen(true);
  };

  const handleSaveRec = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setRError(null);

    if (categories.length === 0) {
      setRError('Create a category first before scheduling a recurring payment.');
      return;
    }

    const dueDate = new Date(`${rNextDue}T12:00:00`);
    const parsed = createRecurringTransactionSchema.safeParse({
      description: rDesc,
      amount: Number(rAmount),
      currency: rCurrency,
      type: rType,
      categoryId: rCategoryId || categories[0]?.id || '',
      accountId: rAccountId || undefined,
      frequency: rFreq,
      nextDueDate: Number.isNaN(dueDate.getTime()) ? new Date() : dueDate,
      isActive: true,
    });

    if (!parsed.success) {
      setRError(parsed.error.issues[0]?.message ?? 'Check recurring details.');
      return;
    }

    setRSubmitting(true);
    try {
      if (editingRec) {
        await editRecurringTransaction(editingRec.id, {
          description: parsed.data.description,
          amount: parsed.data.amount,
          currency: parsed.data.currency,
          type: parsed.data.type,
          categoryId: parsed.data.categoryId,
          accountId: parsed.data.accountId ?? '',
          frequency: parsed.data.frequency,
          nextDueDate: parsed.data.nextDueDate,
        });
        toast({ variant: 'success', title: 'Recurring obligation updated' });
      } else {
        await addRecurringTransaction(parsed.data);
        toast({ variant: 'success', title: 'Recurring obligation added' });
      }
      setRecOpen(false);
    } catch (err) {
      setRError(extractError(err));
    } finally {
      setRSubmitting(false);
    }
  };

  const handleDeleteRec = async () => {
    if (!deletingRec) return;
    setRSubmitting(true);
    try {
      await removeRecurringTransaction(deletingRec.id);
      toast({ variant: 'info', title: 'Recurring obligation deleted' });
      setDeletingRec(null);
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Could not delete recurring item',
        description: extractError(err),
      });
    } finally {
      setRSubmitting(false);
    }
  };

  return (
    <section className="grid gap-6 lg:grid-cols-2">
      {/* Savings Goals */}
      <Card id="savings-goals">
        <CardHeader className="flex-row items-center justify-between gap-3 space-y-0">
          <div className="space-y-1">
            <CardTitle>Savings goals</CardTitle>
            <CardDescription>
              Total saved:{' '}
              <span className="font-mono font-medium text-slate-900 tabular-nums dark:text-slate-100">
                {formatCurrency(goalsSummary.totalSaved, currency)}
              </span>{' '}
              of {formatCurrency(goalsSummary.totalTarget, currency)}
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={openNewGoal}
            disabled={!canPersist}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add goal</span>
          </Button>
        </CardHeader>

        <CardContent className="space-y-5">
          {loading ? (
            <div className="space-y-3">
              <LoadingSkeleton className="h-16 w-full" />
              <LoadingSkeleton className="h-16 w-full" />
            </div>
          ) : goalsSummary.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <PiggyBank
                className="mb-2 h-5 w-5 text-slate-500 dark:text-slate-400"
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                No active savings goals
              </p>
              <p className="mt-1 max-w-xs text-xs text-slate-600 dark:text-slate-400">
                Create a goal such as an emergency fund, Hajj fund, or laptop purchase to track
                progress over time.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={openNewGoal}
                disabled={!canPersist}
                className="mt-4 min-h-[36px]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Create first goal</span>
              </Button>
            </div>
          ) : (
            goalsSummary.items.map(({ goal, remaining, completionPct }) => (
              <div key={goal.id} className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {goal.name}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {goal.targetDate
                        ? `Target ${formatShortDate(goal.targetDate)}`
                        : 'No target date'}{' '}
                      ·{' '}
                      <span className="font-mono tabular-nums">
                        {formatCurrency(remaining, goal.currency)} left
                      </span>
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <span className="mr-1 font-mono text-xs font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                      {completionPct.toFixed(0)}%
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEditGoal(goal)}
                      aria-label={`Edit goal ${goal.name}`}
                      className="h-9 w-9 p-0 sm:h-8 sm:w-8"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeletingGoal(goal)}
                      aria-label={`Delete goal ${goal.name}`}
                      className="h-9 w-9 p-0 text-rose-600 hover:bg-rose-50 sm:h-8 sm:w-8 dark:text-rose-400 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>

                <div
                  role="progressbar"
                  aria-valuenow={Math.round(completionPct)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${goal.name} completion`}
                  className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
                >
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-[width] duration-300"
                    style={{ width: `${Math.min(completionPct, 100)}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                  <span className="font-mono tabular-nums">
                    {formatCurrency(goal.currentAmount, goal.currency)} saved
                  </span>
                  <span className="font-mono tabular-nums">
                    Target {formatCurrency(goal.targetAmount, goal.currency)}
                  </span>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Upcoming Financial Obligations */}
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3 space-y-0">
          <div className="space-y-1">
            <CardTitle>Upcoming payments</CardTitle>
            <CardDescription>
              Scheduled &amp; recurring · est.{' '}
              <span className="font-mono font-medium text-slate-900 tabular-nums dark:text-slate-100">
                {formatCurrency(monthlyRecurringTotal, currency)}/mo
              </span>{' '}
              fixed
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={openNewRec}
            disabled={!canPersist}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add recurring</span>
          </Button>
        </CardHeader>

        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-3 p-6">
              <LoadingSkeleton className="h-12 w-full" />
              <LoadingSkeleton className="h-12 w-full" />
            </div>
          ) : obligations.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
              <CalendarClock
                className="mb-2 h-5 w-5 text-slate-500 dark:text-slate-400"
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                No upcoming payments scheduled
              </p>
              <p className="mt-1 max-w-xs text-xs text-slate-600 dark:text-slate-400">
                Recurring bills and scheduled transactions stay separate from
                completed cash flow until they settle.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={openNewRec}
                disabled={!canPersist}
                className="mt-4 min-h-[36px]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add recurring payment</span>
              </Button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
              {obligations.slice(0, 6).map((item) => {
                const rawRec =
                  item.source === 'recurring'
                    ? recurringTransactions.find((r) => r.id === item.id)
                    : undefined;

                return (
                  <li
                    key={`${item.source}-${item.id}`}
                    className="flex items-center justify-between gap-3 px-6 py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {item.description}
                      </p>
                      <p className="truncate text-xs text-slate-600 dark:text-slate-400">
                        Due {formatShortDate(item.dueDate)} · {item.categoryName}
                        {item.accountName ? ` · ${item.accountName}` : ''} ·{' '}
                        {item.source === 'recurring' && item.frequency
                          ? `Recurring ${RECURRING_FREQUENCY_LABELS[item.frequency].toLowerCase()}`
                          : 'Scheduled'}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <span
                        className={`font-mono text-sm font-medium tabular-nums ${
                          item.type === 'income'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {item.type === 'income' ? '+' : '-'}
                        {formatCurrency(item.amount, item.currency)}
                      </span>
                      {rawRec ? (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditRec(rawRec)}
                            aria-label={`Edit ${rawRec.description}`}
                            className="h-9 w-9 p-0 sm:h-8 sm:w-8"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeletingRec(rawRec)}
                            aria-label={`Delete ${rawRec.description}`}
                            className="h-9 w-9 p-0 text-rose-600 hover:bg-rose-50 sm:h-8 sm:w-8 dark:text-rose-400 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Savings Goal Modal */}
      <Dialog
        open={goalOpen}
        onClose={() => setGoalOpen(false)}
        title={editingGoal ? 'Edit savings goal' : 'Create savings goal'}
        description="Track target savings separately from cash flow to avoid double counting."
      >
        <form onSubmit={handleSaveGoal} className="space-y-4">
          <Input
            label="Goal name"
            value={gName}
            onChange={(e) => setGName(e.target.value)}
            placeholder="e.g. Emergency Fund, Eid Shopping"
            maxLength={80}
            required
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Target amount"
              type="number"
              step="0.01"
              min="0.01"
              value={gTarget}
              onChange={(e) => setGTarget(e.target.value)}
              required
            />
            <Input
              label="Current saved"
              type="number"
              step="0.01"
              min="0"
              value={gCurrent}
              onChange={(e) => setGCurrent(e.target.value)}
              required
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Currency"
              value={gCurrency}
              onChange={(e) => setGCurrency(e.target.value as SupportedCurrency)}
            >
              {SUPPORTED_CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {CURRENCY_LABELS[code]}
                </option>
              ))}
            </Select>
            <Input
              label="Target date (optional)"
              type="date"
              value={gTargetDate}
              onChange={(e) => setGTargetDate(e.target.value)}
            />
          </div>
          {gError ? (
            <p role="alert" className="text-sm font-medium text-rose-600 dark:text-rose-400">
              {gError}
            </p>
          ) : null}
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={() => setGoalOpen(false)} disabled={gSubmitting}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={gSubmitting} loadingText="Saving...">
              {editingGoal ? 'Save goal' : 'Create goal'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Delete Goal Dialog */}
      <Dialog
        open={Boolean(deletingGoal)}
        onClose={() => setDeletingGoal(null)}
        title="Delete savings goal?"
        description="This removes the goal from Cloud Firestore without affecting your account balances."
        footer={
          <>
            <Button variant="outline" onClick={() => setDeletingGoal(null)} disabled={gSubmitting}>
              Cancel
            </Button>
            <Button variant="danger" onClick={() => void handleDeleteGoal()} isLoading={gSubmitting} loadingText="Deleting...">
              Delete goal
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Remove <span className="font-medium text-slate-900 dark:text-slate-100">{deletingGoal?.name}</span>?
        </p>
      </Dialog>

      {/* Recurring Obligation Modal */}
      <Dialog
        open={recOpen}
        onClose={() => setRecOpen(false)}
        title={editingRec ? 'Edit recurring payment' : 'Add recurring payment'}
        description="Track upcoming bills and recurring income separately from completed transactions."
      >
        <form onSubmit={handleSaveRec} className="space-y-4">
          <Input
            label="Description"
            value={rDesc}
            onChange={(e) => setRDesc(e.target.value)}
            placeholder="e.g. House Rent, Wi-Fi Bill"
            maxLength={160}
            required
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Amount"
              type="number"
              step="0.01"
              min="0.01"
              value={rAmount}
              onChange={(e) => setRAmount(e.target.value)}
              required
            />
            <Select
              label="Type"
              value={rType}
              onChange={(e) => setRType(e.target.value as 'income' | 'expense')}
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </Select>
            <Select
              label="Currency"
              value={rCurrency}
              onChange={(e) => setRCurrency(e.target.value as SupportedCurrency)}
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
              label="Category"
              value={rCategoryId || categories[0]?.id || ''}
              onChange={(e) => setRCategoryId(e.target.value)}
            >
              {categories.length === 0 ? (
                <option value="">No categories yet</option>
              ) : (
                categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))
              )}
            </Select>
            <Select
              label="Account (optional)"
              value={rAccountId}
              onChange={(e) => setRAccountId(e.target.value)}
            >
              <option value="">Unassigned</option>
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Frequency"
              value={rFreq}
              onChange={(e) => setRFreq(e.target.value as RecurringFrequency)}
            >
              {RECURRING_FREQUENCIES.map((f) => (
                <option key={f} value={f}>
                  {RECURRING_FREQUENCY_LABELS[f]}
                </option>
              ))}
            </Select>
            <Input
              label="Next due date"
              type="date"
              value={rNextDue}
              onChange={(e) => setRNextDue(e.target.value)}
              required
            />
          </div>
          {rError ? (
            <p role="alert" className="text-sm font-medium text-rose-600 dark:text-rose-400">
              {rError}
            </p>
          ) : null}
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={() => setRecOpen(false)} disabled={rSubmitting}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={rSubmitting} loadingText="Saving...">
              {editingRec ? 'Save changes' : 'Add recurring'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Delete Recurring Dialog */}
      <Dialog
        open={Boolean(deletingRec)}
        onClose={() => setDeletingRec(null)}
        title="Delete recurring payment?"
        description="This removes the scheduled obligation from Cloud Firestore."
        footer={
          <>
            <Button variant="outline" onClick={() => setDeletingRec(null)} disabled={rSubmitting}>
              Cancel
            </Button>
            <Button variant="danger" onClick={() => void handleDeleteRec()} isLoading={rSubmitting} loadingText="Deleting...">
              Delete
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Remove <span className="font-medium text-slate-900 dark:text-slate-100">{deletingRec?.description}</span>?
        </p>
      </Dialog>
    </section>
  );
}
