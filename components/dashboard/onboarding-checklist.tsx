'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowLeftRight,
  CheckCircle2,
  Circle,
  PieChart,
  PiggyBank,
  Wallet,
  X,
} from 'lucide-react';
import { Button, Card, CardContent } from '@/components/ui';

export interface OnboardingChecklistProps {
  userId: string;
  hasAccounts: boolean;
  hasTransactions: boolean;
  hasBudgets: boolean;
  hasSavingsGoals: boolean;
  hasCategories: boolean;
  seedingCategories: boolean;
  onSeedCategories: () => void;
  onAddSavingsGoal: () => void;
}

const STORAGE_PREFIX = 'fintrack-onboarding-dismissed:';
const DISMISS_EVENT = 'fintrack-onboarding-change';
const memoryDismissedKeys = new Set<string>();

function subscribeDismissed(callback: () => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key?.startsWith(STORAGE_PREFIX)) callback();
  };
  window.addEventListener('storage', handleStorage);
  window.addEventListener(DISMISS_EVENT, callback);
  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener(DISMISS_EVENT, callback);
  };
}

function readDismissed(storageKey: string): boolean {
  if (memoryDismissedKeys.has(storageKey)) return true;
  try {
    return window.localStorage.getItem(storageKey) === 'true';
  } catch {
    return false;
  }
}

export function OnboardingChecklist({
  userId,
  hasAccounts,
  hasTransactions,
  hasBudgets,
  hasSavingsGoals,
  hasCategories,
  seedingCategories,
  onSeedCategories,
  onAddSavingsGoal,
}: OnboardingChecklistProps) {
  const storageKey = `${STORAGE_PREFIX}${userId}`;
  const dismissed = React.useSyncExternalStore(
    subscribeDismissed,
    () => readDismissed(storageKey),
    () => false
  );

  const steps = React.useMemo(
    () => [
      {
        id: 'account',
        title: 'Create your first financial account',
        description:
          'Add your bank, cash wallet, or mobile wallet (bKash, Nagad, Rocket) in BDT or another currency.',
        completed: hasAccounts,
        icon: Wallet,
        actionLabel: 'Add account',
        href: '/accounts?action=new',
      },
      {
        id: 'transaction',
        title: 'Add your first transaction',
        description:
          'Log an income, expense, or transfer so balances and cash flow charts update automatically.',
        completed: hasTransactions,
        icon: ArrowLeftRight,
        actionLabel: 'Add transaction',
        href: '/transactions?action=new',
      },
      {
        id: 'budget',
        title: 'Create your first budget',
        description:
          'Set a monthly limit per category with automatic warnings at 75%, 90%, and over 100%.',
        completed: hasBudgets,
        icon: PieChart,
        actionLabel: 'Create budget',
        href: '/budgets?action=new',
      },
      {
        id: 'goal',
        title: 'Set up your first savings goal',
        description:
          'Track an emergency fund or target purchase separately from your daily spending.',
        completed: hasSavingsGoals,
        icon: PiggyBank,
        actionLabel: 'Add goal',
        onClick: onAddSavingsGoal,
      },
    ],
    [hasAccounts, hasTransactions, hasBudgets, hasSavingsGoals, onAddSavingsGoal]
  );

  const completedCount = steps.filter((step) => step.completed).length;
  const totalCount = steps.length;
  const progressPct = Math.round((completedCount / totalCount) * 100);

  if (dismissed || completedCount === totalCount) {
    return null;
  }

  const handleDismiss = () => {
    memoryDismissedKeys.add(storageKey);
    try {
      window.localStorage.setItem(storageKey, 'true');
    } catch {
      // Ignore storage errors (private mode / extensions).
    }
    window.dispatchEvent(new Event(DISMISS_EVENT));
  };

  return (
    <Card aria-labelledby="onboarding-title">
      <CardContent className="space-y-5 p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <h2
              id="onboarding-title"
              className="font-display text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100"
            >
              Let&apos;s set up your financial workspace.
            </h2>
            <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-400">
              Complete a few simple steps to start managing your money with FinTrack.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {!hasCategories ? (
              <Button
                variant="outline"
                size="sm"
                onClick={onSeedCategories}
                isLoading={seedingCategories}
                loadingText="Adding..."
              >
                Add starter categories
              </Button>
            ) : null}
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDismiss}
              aria-label="Dismiss setup checklist"
              className="text-slate-600 dark:text-slate-400"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span className="sm:inline">Skip</span>
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
            <span className="tabular-nums">
              {completedCount} of {totalCount} steps completed
            </span>
            <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {progressPct}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Workspace setup progress"
            className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
          >
            <div
              className="h-full rounded-full bg-emerald-500 transition-[width] duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <ol className="divide-y divide-slate-200/80 border-t border-slate-200/80 dark:divide-slate-800/80 dark:border-slate-800/80">
          {steps.map((step, index) => {
            const StepIcon = step.icon;
            return (
              <li
                key={step.id}
                className="flex flex-col gap-3 py-3.5 first:pt-4 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                      step.completed
                        ? 'border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400'
                        : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-[#0B1220] dark:text-slate-400'
                    }`}
                    aria-hidden="true"
                  >
                    <StepIcon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span
                        className={`text-sm font-medium ${
                          step.completed
                            ? 'text-slate-600 line-through dark:text-slate-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {index + 1}. {step.title}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-medium ${
                          step.completed
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {step.completed ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Done</span>
                          </>
                        ) : (
                          <>
                            <Circle className="h-3 w-3" aria-hidden="true" />
                            <span>Pending</span>
                          </>
                        )}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {step.description}
                    </p>
                  </div>
                </div>

                {!step.completed ? (
                  <div className="shrink-0 pl-11 sm:pl-0">
                    {step.href ? (
                      <Link href={step.href}>
                        <Button variant="outline" size="sm" className="min-h-[36px]">
                          {step.actionLabel}
                        </Button>
                      </Link>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={step.onClick}
                        className="min-h-[36px]"
                      >
                        {step.actionLabel}
                      </Button>
                    )}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}
