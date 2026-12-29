'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Lightbulb,
  Plus,
} from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  LoadingSkeleton,
} from '@/components/ui';
import type {
  BudgetPerformanceItem,
  FinancialInsight,
} from '@/lib/finance/engine';
import { formatCurrency, formatMonthLabel } from '@/lib/format';

interface InsightsAndBudgetsProps {
  budgets: BudgetPerformanceItem[];
  insights: FinancialInsight[];
  currentMonthKey: string;
  loading: boolean;
}

const BUDGET_STATUS_META = {
  ok: {
    label: 'On track',
    bar: 'bg-emerald-500',
    text: 'text-emerald-700 dark:text-emerald-400',
    icon: CheckCircle2,
  },
  warning75: {
    label: 'Warning · 75%+',
    bar: 'bg-amber-500',
    text: 'text-amber-700 dark:text-amber-400',
    icon: AlertTriangle,
  },
  warning90: {
    label: 'High warning · 90%+',
    bar: 'bg-orange-500',
    text: 'text-orange-700 dark:text-orange-400',
    icon: AlertTriangle,
  },
  over: {
    label: 'Exceeded (>100%)',
    bar: 'bg-rose-500',
    text: 'text-rose-600 dark:text-rose-400',
    icon: AlertCircle,
  },
} as const;

export function InsightsAndBudgets({
  budgets,
  insights,
  currentMonthKey,
  loading,
}: InsightsAndBudgetsProps) {
  return (
    <section className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
      {/* Budget Performance */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div className="space-y-1">
            <CardTitle>Budget performance</CardTitle>
            <CardDescription>
              Active spending caps · {formatMonthLabel(currentMonthKey)}
            </CardDescription>
          </div>
          <Link
            href="/budgets"
            className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-emerald-700 hover:text-emerald-600 dark:text-emerald-400 dark:hover:text-emerald-300"
          >
            <span>Manage</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </CardHeader>

        <CardContent className="space-y-5">
          {loading ? (
            <div className="space-y-4">
              <LoadingSkeleton className="h-14 w-full" />
              <LoadingSkeleton className="h-14 w-full" />
              <LoadingSkeleton className="h-14 w-full" />
            </div>
          ) : budgets.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <div className="space-y-1">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  No active budgets for {formatMonthLabel(currentMonthKey)}
                </p>
                <p className="max-w-xs text-xs text-slate-600 dark:text-slate-400">
                  Set category limits to get automatic warnings at 75%, 90%, and
                  over 100%.
                </p>
              </div>
              <Link href="/budgets?action=new">
                <Button variant="outline" size="sm">
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Create budget</span>
                </Button>
              </Link>
            </div>
          ) : (
            budgets.slice(0, 5).map((item) => {
              const meta = BUDGET_STATUS_META[item.status];
              const StatusIcon = meta.icon;
              return (
                <Link
                  key={item.budget.id}
                  href={`/budgets?focus=${item.budget.id}`}
                  className="block space-y-2 rounded-lg p-1 -m-1 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                    <div className="min-w-0">
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {item.budget.name}
                      </span>
                      <span className="ml-2 text-xs text-slate-600 dark:text-slate-400">
                        {item.categoryName}
                      </span>
                    </div>
                    <span className={`inline-flex shrink-0 items-center gap-1 text-xs font-medium ${meta.text}`}>
                      <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{meta.label}</span>
                    </span>
                  </div>

                  <div
                    role="progressbar"
                    aria-valuenow={Math.round(item.percentUsed)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${item.budget.name} consumption`}
                    className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
                  >
                    <div
                      className={`h-full rounded-full transition-[width] duration-300 ${meta.bar}`}
                      style={{ width: `${Math.min(item.percentUsed, 100)}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono tabular-nums">
                      {formatCurrency(item.spent, item.budget.currency)} spent of{' '}
                      {formatCurrency(item.budget.limitAmount, item.budget.currency)}
                    </span>
                    <span className="font-mono tabular-nums">
                      {item.percentUsed.toFixed(0)}% ·{' '}
                      {item.remaining >= 0
                        ? `${formatCurrency(item.remaining, item.budget.currency)} left`
                        : `${formatCurrency(Math.abs(item.remaining), item.budget.currency)} over`}
                    </span>
                  </div>
                </Link>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Financial Insights */}
      <Card>
        <CardHeader>
          <CardTitle>Financial insights</CardTitle>
          <CardDescription>
            Calculated directly from your completed records
          </CardDescription>
        </CardHeader>

        <CardContent>
          {loading ? (
            <div className="space-y-3">
              <LoadingSkeleton className="h-14 w-full" />
              <LoadingSkeleton className="h-14 w-full" />
              <LoadingSkeleton className="h-14 w-full" />
            </div>
          ) : insights.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Lightbulb
                className="mb-2 h-5 w-5 text-slate-400 dark:text-slate-600"
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Not enough data for insights yet
              </p>
              <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
                As you log transactions and budgets across periods, observations
                appear here based strictly on your actual history.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
              {insights.map((insight) => {
                const Icon =
                  insight.tone === 'positive'
                    ? CheckCircle2
                    : insight.tone === 'warning'
                      ? AlertTriangle
                      : Lightbulb;
                const iconClass =
                  insight.tone === 'positive'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : insight.tone === 'warning'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-sky-600 dark:text-sky-400';

                return (
                  <li
                    key={insight.id}
                    className="flex items-start gap-3 py-3.5 first:pt-0 last:pb-0"
                  >
                    <Icon
                      className={`mt-0.5 h-4 w-4 shrink-0 ${iconClass}`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {insight.title}
                      </p>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {insight.detail}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
