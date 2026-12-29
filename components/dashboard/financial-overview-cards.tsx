'use client';

import * as React from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Minus,
  Percent,
  PiggyBank,
  Scale,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { Card, CardContent, LoadingSkeleton } from '@/components/ui';
import type { FinancialOverview } from '@/lib/finance/engine';
import { formatCurrency } from '@/lib/format';
import type { SupportedCurrency } from '@/types';

interface FinancialOverviewCardsProps {
  overview: FinancialOverview;
  currency: SupportedCurrency;
  periodLabel: string;
  loading: boolean;
}

function DeltaIndicator({
  percentChange,
  deltaPoints,
  invertPolarity = false,
  suffix = 'vs prev period',
}: {
  percentChange?: number | null;
  deltaPoints?: number | null;
  invertPolarity?: boolean;
  suffix?: string;
}) {
  const value = deltaPoints !== undefined ? deltaPoints : percentChange;
  if (value === null || value === undefined) {
    return (
      <p className="text-xs text-slate-600 dark:text-slate-400">
        No prior period baseline yet
      </p>
    );
  }

  const isFlat = Math.abs(value) < 0.1;
  const isUp = value > 0;
  const isPositive = isFlat ? null : invertPolarity ? !isUp : isUp;

  const colorClass = isFlat
    ? 'text-slate-500 dark:text-slate-400'
    : isPositive
      ? 'text-emerald-700 dark:text-emerald-400'
      : 'text-rose-600 dark:text-rose-400';

  const Icon = isFlat ? Minus : isUp ? ArrowUpRight : ArrowDownRight;
  const formatted =
    deltaPoints !== undefined
      ? `${isUp ? '+' : ''}${value.toFixed(1)} pp`
      : `${isUp ? '+' : ''}${value.toFixed(1)}%`;

  return (
    <p className={`flex items-center gap-1 text-xs font-medium tabular-nums ${colorClass}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>
        {formatted} {suffix}
      </span>
    </p>
  );
}

export function FinancialOverviewCards({
  overview,
  currency,
  periodLabel,
  loading,
}: FinancialOverviewCardsProps) {
  return (
    <section
      aria-label="Financial overview"
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
    >
      {/* 1. Total Balance */}
      <Card>
        <CardContent className="space-y-2.5 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total balance
            </span>
            <Wallet
              className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500"
              aria-hidden="true"
            />
          </div>
          {loading ? (
            <LoadingSkeleton className="h-8 w-36" />
          ) : (
            <p className="font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
              {formatCurrency(overview.totalBalance, currency)}
            </p>
          )}
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {overview.activeAccountsCount}{' '}
            {overview.activeAccountsCount === 1
              ? 'active account'
              : 'active accounts'}{' '}
            · excludes archived
          </p>
        </CardContent>
      </Card>

      {/* 2. Income */}
      <Card>
        <CardContent className="space-y-2.5 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Income · {periodLabel}
            </span>
            <TrendingUp
              className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
          </div>
          {loading ? (
            <LoadingSkeleton className="h-8 w-36" />
          ) : (
            <p className="font-mono text-2xl font-semibold tracking-tight text-emerald-700 tabular-nums dark:text-emerald-400">
              {formatCurrency(overview.income.current, currency)}
            </p>
          )}
          <DeltaIndicator percentChange={overview.income.percentChange} />
        </CardContent>
      </Card>

      {/* 3. Expenses */}
      <Card>
        <CardContent className="space-y-2.5 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Expenses · {periodLabel}
            </span>
            <TrendingDown
              className="h-4 w-4 shrink-0 text-rose-500 dark:text-rose-400"
              aria-hidden="true"
            />
          </div>
          {loading ? (
            <LoadingSkeleton className="h-8 w-36" />
          ) : (
            <p className="font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
              {formatCurrency(overview.expenses.current, currency)}
            </p>
          )}
          <DeltaIndicator
            percentChange={overview.expenses.percentChange}
            invertPolarity
          />
        </CardContent>
      </Card>

      {/* 4. Net Cash Flow */}
      <Card>
        <CardContent className="space-y-2.5 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Net cash flow
            </span>
            <Scale
              className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500"
              aria-hidden="true"
            />
          </div>
          {loading ? (
            <LoadingSkeleton className="h-8 w-36" />
          ) : (
            <p
              className={`font-mono text-2xl font-semibold tracking-tight tabular-nums ${
                overview.netCashFlow.current >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {formatCurrency(overview.netCashFlow.current, currency, {
                showSign: true,
              })}
            </p>
          )}
          <DeltaIndicator percentChange={overview.netCashFlow.percentChange} />
        </CardContent>
      </Card>

      {/* 5. Total Savings (active goals, kept separate from account balances to prevent double-counting) */}
      <Card>
        <CardContent className="space-y-2.5 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total savings
            </span>
            <PiggyBank
              className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
          </div>
          {loading ? (
            <LoadingSkeleton className="h-8 w-36" />
          ) : (
            <p className="font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
              {formatCurrency(overview.totalSavings, currency)}
            </p>
          )}
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {overview.activeGoalsCount}{' '}
            {overview.activeGoalsCount === 1 ? 'active goal' : 'active goals'}
            {overview.savingsAccountsBalance > 0
              ? ` · ${formatCurrency(overview.savingsAccountsBalance, currency)} in savings accts`
              : ''}
          </p>
        </CardContent>
      </Card>

      {/* 6. Savings Rate */}
      <Card>
        <CardContent className="space-y-2.5 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Savings rate
            </span>
            <Percent
              className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500"
              aria-hidden="true"
            />
          </div>
          {loading ? (
            <LoadingSkeleton className="h-8 w-24" />
          ) : (
            <p
              className={`font-mono text-2xl font-semibold tracking-tight tabular-nums ${
                overview.savingsRate === null
                  ? 'text-slate-400 dark:text-slate-500'
                  : overview.savingsRate >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {overview.savingsRate === null
                ? '—'
                : `${overview.savingsRate.toFixed(1)}%`}
            </p>
          )}
          {overview.savingsRate === null ? (
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Record completed income to calculate
            </p>
          ) : (
            <DeltaIndicator deltaPoints={overview.savingsRateDelta} />
          )}
        </CardContent>
      </Card>
    </section>
  );
}
