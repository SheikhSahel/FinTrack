'use client';

import * as React from 'react';
import Link from 'next/link';
import { AlertCircle, Plus, TrendingUp } from 'lucide-react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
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
import type { CashFlowPoint } from '@/lib/finance/engine';
import { formatCurrency } from '@/lib/format';
import type { CashFlowGranularity, SupportedCurrency } from '@/types';

interface CashFlowChartProps {
  data: CashFlowPoint[];
  currency: SupportedCurrency;
  periodLabel: string;
  granularity: CashFlowGranularity;
  allowedGranularities: CashFlowGranularity[];
  onGranularityChange: (granularity: CashFlowGranularity) => void;
  isDark: boolean;
  loading: boolean;
  hasTransactions: boolean;
  error?: string | null;
  canPersist?: boolean;
}

const GRANULARITY_LABELS: Record<CashFlowGranularity, string> = {
  weekly: 'Weekly',
  monthly: 'Monthly',
  yearly: 'Yearly',
};

interface TooltipEntry {
  dataKey?: string | number;
  name?: string;
  value?: number | string;
  color?: string;
}

function CashFlowTooltip({
  active,
  payload,
  label,
  currency,
}: {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string;
  currency: SupportedCurrency;
}) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs shadow-lg dark:border-slate-700 dark:bg-[#0F172A]">
      {label ? (
        <p className="mb-1.5 font-display font-semibold text-slate-900 dark:text-slate-100">
          {label}
        </p>
      ) : null}
      <ul className="space-y-1">
        {payload.map((entry) => (
          <li
            key={String(entry.dataKey ?? entry.name)}
            className="flex items-center justify-between gap-4"
          >
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: entry.color }}
                aria-hidden="true"
              />
              <span>{entry.name}</span>
            </span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
              {formatCurrency(Number(entry.value ?? 0), currency, {
                showSign: entry.dataKey === 'net',
              })}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CashFlowChart({
  data,
  currency,
  periodLabel,
  granularity,
  allowedGranularities,
  onGranularityChange,
  isDark,
  loading,
  hasTransactions,
  error = null,
  canPersist = true,
}: CashFlowChartProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const gridStroke = isDark ? '#1E293B' : '#E2E8F0';
  const axisTick = isDark ? '#CBD5E1' : '#475569';

  const summary = React.useMemo(() => {
    const income = data.reduce((sum, p) => sum + p.income, 0);
    const expenses = data.reduce((sum, p) => sum + p.expenses, 0);
    return {
      income,
      expenses,
      net: income - expenses,
    };
  }, [data]);

  const chartAriaLabel = `Cash flow chart for ${periodLabel} (${GRANULARITY_LABELS[granularity].toLowerCase()}): income ${formatCurrency(summary.income, currency)}, expenses ${formatCurrency(summary.expenses, currency)}, net cash flow ${formatCurrency(summary.net, currency, { showSign: true })}.`;

  return (
    <Card className="flex flex-col">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <CardTitle>Cash flow analysis</CardTitle>
          <CardDescription>
            Completed income, expenses, and net cash flow · {periodLabel}
          </CardDescription>
        </div>

        {allowedGranularities.length > 1 ? (
          <div
            role="tablist"
            aria-label="Chart granularity"
            className="inline-flex w-fit shrink-0 rounded-lg bg-slate-100 p-1 dark:bg-[#0B1220]"
          >
            {allowedGranularities.map((g) => (
              <button
                key={g}
                type="button"
                role="tab"
                aria-selected={granularity === g}
                onClick={() => onGranularityChange(g)}
                className={`h-8 rounded-md px-3 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer sm:h-7 sm:px-2.5 ${
                  granularity === g
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {GRANULARITY_LABELS[g]}
              </button>
            ))}
          </div>
        ) : null}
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
              Unable to display cash flow chart
            </p>
            <p className="max-w-xs text-xs text-slate-600 dark:text-slate-400">
              {error}
            </p>
          </div>
        ) : !hasTransactions ? (
          <div className="flex h-64 flex-col items-center justify-center gap-3 text-center sm:h-72">
            <TrendingUp
              className="h-6 w-6 text-slate-500 dark:text-slate-400"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                No completed cash flow yet
              </p>
              <p className="max-w-xs text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Record your first income or expense entry to visualise trends.
                Transfers, scheduled, and cancelled entries stay excluded.
              </p>
            </div>
            <Link href="/transactions?action=new">
              <Button variant="outline" size="sm" disabled={!canPersist}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add transaction</span>
              </Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div
              role="img"
              aria-label={chartAriaLabel}
              className="h-64 w-full sm:h-72"
            >
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={data}
                  margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  barGap={4}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke={gridStroke}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: axisTick }}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={14}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: axisTick }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(val: number) =>
                      formatCurrency(val, currency, { compact: true })
                    }
                    width={62}
                  />
                  <Tooltip
                    cursor={{
                      fill: isDark
                        ? 'rgba(148,163,184,0.08)'
                        : 'rgba(15,23,42,0.04)',
                    }}
                    content={<CashFlowTooltip currency={currency} />}
                  />
                  <Bar
                    dataKey="income"
                    name="Income"
                    fill="#10B981"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={26}
                    isAnimationActive={!prefersReducedMotion}
                  />
                  <Bar
                    dataKey="expenses"
                    name="Expenses"
                    fill={isDark ? '#F43F5E' : '#E11D48'}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={26}
                    isAnimationActive={!prefersReducedMotion}
                  />
                  <Line
                    type="monotone"
                    dataKey="net"
                    name="Net cash flow"
                    stroke={isDark ? '#38BDF8' : '#0284C7'}
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    activeDot={{ r: 5 }}
                    isAnimationActive={!prefersReducedMotion}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" aria-hidden="true" />
                  <span>Income</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" aria-hidden="true" />
                  <span>Expenses</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-0.5 w-4 rounded-full bg-sky-500" aria-hidden="true" />
                  <span>Net cash flow</span>
                </span>
              </div>
              <span className="font-mono tabular-nums">
                Net:{' '}
                <strong
                  className={
                    summary.net >= 0
                      ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                      : 'font-semibold text-rose-600 dark:text-rose-400'
                  }
                >
                  {formatCurrency(summary.net, currency, { showSign: true })}
                </strong>
              </span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
