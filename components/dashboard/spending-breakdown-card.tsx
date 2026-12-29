'use client';

import * as React from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowDownRight, ArrowUpRight, PieChart as PieIcon, Plus } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  LoadingSkeleton,
} from '@/components/ui';
import { usePrefersReducedMotion } from '@/hooks/use-reduced-motion';
import type { SpendingBreakdownItem } from '@/lib/finance/engine';
import { formatCurrency } from '@/lib/format';
import type { SupportedCurrency } from '@/types';

interface SpendingBreakdownCardProps {
  items: SpendingBreakdownItem[];
  currency: SupportedCurrency;
  periodLabel: string;
  isDark: boolean;
  loading: boolean;
  error?: string | null;
  canPersist?: boolean;
}

interface PieTooltipPayload {
  name?: string;
  value?: number;
  payload?: SpendingBreakdownItem;
}

function BreakdownTooltip({
  active,
  payload,
  currency,
}: {
  active?: boolean;
  payload?: PieTooltipPayload[];
  currency: SupportedCurrency;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  const value = Number(payload[0]?.value ?? 0);

  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-slate-700 dark:bg-[#0F172A]">
      <p className="font-display font-semibold text-slate-900 dark:text-slate-100">
        {payload[0]?.name}
      </p>
      <p className="mt-0.5 font-mono font-medium text-slate-700 tabular-nums dark:text-slate-200">
        {formatCurrency(value, currency)}
        {item ? ` · ${item.sharePct.toFixed(1)}%` : ''}
      </p>
    </div>
  );
}

export function SpendingBreakdownCard({
  items,
  currency,
  periodLabel,
  loading,
  error = null,
  canPersist = true,
}: SpendingBreakdownCardProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const chartSliceData = React.useMemo(() => items.slice(0, 7), [items]);
  const totalSpent = React.useMemo(
    () => items.reduce((sum, item) => sum + item.total, 0),
    [items]
  );

  const chartAriaLabel =
    items.length === 0
      ? `No expense breakdown for ${periodLabel}.`
      : `Spending breakdown for ${periodLabel}: total ${formatCurrency(totalSpent, currency)} across ${items.length} categories. Top category: ${items[0].name} at ${items[0].sharePct.toFixed(1)}%.`;

  return (
    <Card className="flex flex-col">
      <CardHeader>
        <CardTitle>Spending breakdown</CardTitle>
        <CardDescription>
          Completed expenses by category · {periodLabel}
        </CardDescription>
      </CardHeader>

      <CardContent className="flex-1 pt-5">
        {loading ? (
          <LoadingSkeleton className="h-64 w-full sm:h-72" />
        ) : error ? (
          <div
            role="alert"
            className="flex h-64 flex-col items-center justify-center gap-2 text-center sm:h-72"
          >
            <AlertCircle
              className="h-6 w-6 text-rose-600 dark:text-rose-400"
              aria-hidden="true"
            />
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              Unable to load spending breakdown
            </p>
            <p className="max-w-xs text-xs text-slate-600 dark:text-slate-400">
              {error}
            </p>
          </div>
        ) : items.length === 0 ? (
          <div className="flex h-64 flex-col items-center justify-center gap-3 text-center sm:h-72">
            <PieIcon
              className="h-6 w-6 text-slate-500 dark:text-slate-400"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                No category expenses in this period
              </p>
              <p className="max-w-xs text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Log completed expenses to compare spending shares across your
                categories.
              </p>
            </div>
            <Link href="/transactions?action=new">
              <Button variant="outline" size="sm" disabled={!canPersist}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add expense</span>
              </Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            <div
              role="img"
              aria-label={chartAriaLabel}
              className="relative mx-auto h-48 w-full max-w-[220px]"
            >
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartSliceData}
                    dataKey="total"
                    nameKey="name"
                    innerRadius={58}
                    outerRadius={84}
                    paddingAngle={2}
                    stroke="none"
                    isAnimationActive={!prefersReducedMotion}
                  >
                    {chartSliceData.map((entry) => (
                      <Cell key={entry.categoryId} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<BreakdownTooltip currency={currency} />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Total spent
                </span>
                <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                  {formatCurrency(totalSpent, currency, { compact: totalSpent >= 100_000 })}
                </span>
              </div>
            </div>

            <div className="flex items-baseline justify-between border-b border-slate-200/80 pb-2 text-xs text-slate-600 dark:border-slate-800/80 dark:text-slate-400">
              <span>{items.length} {items.length === 1 ? 'category' : 'categories'}</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                {formatCurrency(totalSpent, currency)}
              </span>
            </div>

            <ul className="max-h-56 space-y-3 overflow-y-auto pr-1 text-sm">
              {items.slice(0, 8).map((item) => {
                const hasDelta = item.changePct !== null && Math.abs(item.changePct) >= 1;
                const isUp = item.changePct !== null && item.changePct > 0;
                const changeColor = !hasDelta
                  ? 'text-slate-600 dark:text-slate-400'
                  : isUp
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-700 dark:text-emerald-400';

                return (
                  <li key={item.categoryId} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                          aria-hidden="true"
                        />
                        <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                          {item.name}
                        </span>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="font-mono text-xs font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                          {formatCurrency(item.total, currency)}
                        </p>
                        <p className="flex items-center justify-end gap-1 font-mono text-[11px] text-slate-600 tabular-nums dark:text-slate-400">
                          <span>{item.sharePct.toFixed(1)}%</span>
                          {hasDelta && item.changePct !== null ? (
                            <span
                              className={`inline-flex items-center gap-0.5 font-medium ${changeColor}`}
                              title="Compared with previous reporting period"
                            >
                              {isUp ? (
                                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                              ) : (
                                <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
                              )}
                              <span className="sr-only">{isUp ? 'up' : 'down'}</span>
                              <span>{Math.abs(item.changePct).toFixed(0)}%</span>
                            </span>
                          ) : null}
                        </p>
                      </div>
                    </div>
                    <div
                      aria-hidden="true"
                      className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                    >
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(Math.max(item.sharePct, 2), 100)}%`,
                          backgroundColor: item.color,
                        }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
