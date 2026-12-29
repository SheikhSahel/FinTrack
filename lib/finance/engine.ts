import { timestampToDate } from '@/lib/format';
import type {
  Account,
  Budget,
  CashFlowGranularity,
  Category,
  DashboardPeriod,
  RecurringFrequency,
  RecurringTransaction,
  SavingsGoal,
  SupportedCurrency,
  Transaction,
} from '@/types';

export interface DateRange {
  start: Date;
  end: Date;
  label: string;
}

export interface ComparisonMetric {
  current: number;
  previous: number | null;
  delta: number | null;
  percentChange: number | null;
}

export interface FinancialOverview {
  totalBalance: number;
  activeAccountsCount: number;
  income: ComparisonMetric;
  expenses: ComparisonMetric;
  netCashFlow: ComparisonMetric;
  totalSavings: number;
  activeGoalsCount: number;
  savingsAccountsBalance: number;
  savingsRate: number | null;
  previousSavingsRate: number | null;
  savingsRateDelta: number | null;
}

export interface CashFlowPoint {
  key: string;
  label: string;
  income: number;
  expenses: number;
  net: number;
}

export interface SpendingBreakdownItem {
  categoryId: string;
  name: string;
  color: string;
  total: number;
  sharePct: number;
  previousTotal: number;
  changePct: number | null;
}

export type BudgetThresholdStatus = 'ok' | 'warning75' | 'warning90' | 'over';

export interface BudgetPerformanceItem {
  budget: Budget;
  categoryName: string;
  categoryColor: string;
  spent: number;
  remaining: number;
  percentUsed: number;
  status: BudgetThresholdStatus;
}

export interface SavingsGoalSummaryItem {
  goal: SavingsGoal;
  remaining: number;
  completionPct: number;
}

export interface SavingsGoalsSummary {
  items: SavingsGoalSummaryItem[];
  totalSaved: number;
  totalTarget: number;
  overallCompletionPct: number;
}

export interface UpcomingObligationItem {
  id: string;
  source: 'recurring' | 'scheduled';
  description: string;
  type: 'income' | 'expense';
  amount: number;
  currency: SupportedCurrency;
  dueDate: Date;
  categoryName: string;
  categoryColor: string;
  accountName: string | null;
  frequency: RecurringFrequency | null;
}

export type InsightTone = 'positive' | 'warning' | 'neutral';

export interface FinancialInsight {
  id: string;
  title: string;
  detail: string;
  tone: InsightTone;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function isCompletedTransaction(tx: Transaction): boolean {
  const status = tx.status ?? 'completed';
  return status === 'completed';
}

export function isScheduledTransaction(tx: Transaction): boolean {
  return tx.status === 'scheduled';
}

export function isCancelledTransaction(tx: Transaction): boolean {
  return tx.status === 'cancelled';
}

export function isTransferTransaction(tx: Transaction): boolean {
  return tx.type === 'transfer';
}

/**
 * Returns the date bounds for the selected reporting period and its equal-length
 * preceding comparison window.
 */
export function getPeriodRanges(
  period: DashboardPeriod,
  referenceDate = new Date()
): { current: DateRange; previous: DateRange } {
  const end = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    23,
    59,
    59,
    999
  );

  const daysByPeriod: Record<DashboardPeriod, number> = {
    '7d': 7,
    '30d': 30,
    '3m': 90,
    '6m': 180,
    '12m': 365,
  };

  const labels: Record<DashboardPeriod, string> = {
    '7d': 'Last 7 days',
    '30d': 'Last 30 days',
    '3m': 'Last 3 months',
    '6m': 'Last 6 months',
    '12m': 'Last 12 months',
  };

  const days = daysByPeriod[period];
  const start = new Date(end.getTime() - (days - 1) * DAY_MS);
  start.setHours(0, 0, 0, 0);

  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - (days - 1) * DAY_MS);
  prevStart.setHours(0, 0, 0, 0);

  return {
    current: { start, end, label: labels[period] },
    previous: { start: prevStart, end: prevEnd, label: 'Previous period' },
  };
}

export function getDefaultGranularity(
  period: DashboardPeriod
): CashFlowGranularity {
  if (period === '7d' || period === '30d') return 'weekly';
  if (period === '12m') return 'monthly';
  return 'monthly';
}

export function getAllowedGranularities(
  period: DashboardPeriod
): CashFlowGranularity[] {
  if (period === '7d' || period === '30d') return ['weekly'];
  if (period === '3m' || period === '6m') return ['weekly', 'monthly'];
  return ['weekly', 'monthly', 'yearly'];
}

function isWithinRange(date: Date, range: DateRange): boolean {
  const time = date.getTime();
  return time >= range.start.getTime() && time <= range.end.getTime();
}

/**
 * Calculates actual completed income, expenses, and net cash flow within a range.
 * - Excludes transfers between user accounts.
 * - Excludes cancelled and scheduled transactions.
 * - Refunds reduce the matching bucket (expense refunds subtract from expenses;
 *   income reversals subtract from income) and clamp at 0 to avoid negative totals.
 */
export function calculatePeriodTotals(
  transactions: readonly Transaction[],
  range: DateRange
): { income: number; expenses: number; net: number; count: number } {
  let income = 0;
  let expenses = 0;
  let count = 0;

  for (const tx of transactions) {
    if (!isCompletedTransaction(tx) || isTransferTransaction(tx)) continue;
    const occurred = timestampToDate(tx.occurredAt);
    if (!isWithinRange(occurred, range)) continue;

    count += 1;
    if (tx.type === 'income') {
      income += tx.isRefund ? -tx.amount : tx.amount;
    } else if (tx.type === 'expense') {
      expenses += tx.isRefund ? -tx.amount : tx.amount;
    }
  }

  const safeIncome = Math.max(0, Number(income.toFixed(2)));
  const safeExpenses = Math.max(0, Number(expenses.toFixed(2)));

  return {
    income: safeIncome,
    expenses: safeExpenses,
    net: Number((safeIncome - safeExpenses).toFixed(2)),
    count,
  };
}

function buildComparison(
  current: number,
  previous: number,
  hasPreviousData: boolean
): ComparisonMetric {
  if (!hasPreviousData) {
    return { current, previous: null, delta: null, percentChange: null };
  }
  const delta = Number((current - previous).toFixed(2));
  const percentChange =
    Math.abs(previous) > 0.001
      ? Number(((delta / Math.abs(previous)) * 100).toFixed(1))
      : null;

  return { current, previous, delta, percentChange };
}

export function calculateTotalBalance(accounts: readonly Account[]): number {
  return Number(
    accounts
      .filter((acc) => !acc.isArchived)
      .reduce((sum, acc) => sum + acc.balance, 0)
      .toFixed(2)
  );
}

export function calculateFinancialOverview(
  accounts: readonly Account[],
  transactions: readonly Transaction[],
  savingsGoals: readonly SavingsGoal[],
  period: DashboardPeriod,
  referenceDate = new Date()
): FinancialOverview {
  const { current: currentRange, previous: previousRange } = getPeriodRanges(
    period,
    referenceDate
  );

  const activeAccounts = accounts.filter((a) => !a.isArchived);
  const totalBalance = calculateTotalBalance(activeAccounts);
  const savingsAccountsBalance = Number(
    activeAccounts
      .filter((a) => a.type === 'savings')
      .reduce((sum, a) => sum + a.balance, 0)
      .toFixed(2)
  );

  const activeGoals = savingsGoals.filter((g) => g.isActive);
  const totalSavings = Number(
    activeGoals.reduce((sum, g) => sum + g.currentAmount, 0).toFixed(2)
  );

  const currentTotals = calculatePeriodTotals(transactions, currentRange);
  const previousTotals = calculatePeriodTotals(transactions, previousRange);
  const hasPrevData = previousTotals.count > 0;

  const savingsRate =
    currentTotals.income > 0
      ? Number(
          (((currentTotals.income - currentTotals.expenses) /
            currentTotals.income) *
            100).toFixed(1)
        )
      : null;

  const previousSavingsRate =
    hasPrevData && previousTotals.income > 0
      ? Number(
          (((previousTotals.income - previousTotals.expenses) /
            previousTotals.income) *
            100).toFixed(1)
        )
      : null;

  const savingsRateDelta =
    savingsRate !== null && previousSavingsRate !== null
      ? Number((savingsRate - previousSavingsRate).toFixed(1))
      : null;

  return {
    totalBalance,
    activeAccountsCount: activeAccounts.length,
    income: buildComparison(
      currentTotals.income,
      previousTotals.income,
      hasPrevData
    ),
    expenses: buildComparison(
      currentTotals.expenses,
      previousTotals.expenses,
      hasPrevData
    ),
    netCashFlow: buildComparison(
      currentTotals.net,
      previousTotals.net,
      hasPrevData
    ),
    totalSavings,
    activeGoalsCount: activeGoals.length,
    savingsAccountsBalance,
    savingsRate,
    previousSavingsRate,
    savingsRateDelta,
  };
}

function startOfWeek(date: Date): Date {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = result.getDay();
  const diff = (day + 6) % 7; // Monday start
  result.setDate(result.getDate() - diff);
  result.setHours(0, 0, 0, 0);
  return result;
}

function formatBucketKeyAndLabel(
  date: Date,
  granularity: CashFlowGranularity
): { key: string; label: string } {
  if (granularity === 'yearly') {
    const year = String(date.getFullYear());
    return { key: year, label: year };
  }
  if (granularity === 'weekly') {
    const monday = startOfWeek(date);
    const key = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`;
    const label = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
    }).format(monday);
    return { key, label };
  }
  const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  const label = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    year: '2-digit',
  }).format(new Date(date.getFullYear(), date.getMonth(), 1));
  return { key, label };
}

export function buildCashFlowSeries(
  transactions: readonly Transaction[],
  period: DashboardPeriod,
  granularity: CashFlowGranularity,
  referenceDate = new Date()
): CashFlowPoint[] {
  const { current: range } = getPeriodRanges(period, referenceDate);
  const buckets = new Map<string, { label: string; income: number; expenses: number }>();

  // Pre-seed ordered empty buckets so gaps appear cleanly on the axis.
  if (granularity === 'yearly') {
    const cursor = new Date(range.start.getFullYear(), 0, 1);
    while (cursor.getFullYear() <= range.end.getFullYear()) {
      const { key, label } = formatBucketKeyAndLabel(cursor, 'yearly');
      buckets.set(key, { label, income: 0, expenses: 0 });
      cursor.setFullYear(cursor.getFullYear() + 1);
    }
  } else if (granularity === 'monthly') {
    const cursor = new Date(range.start.getFullYear(), range.start.getMonth(), 1);
    const endMonth = new Date(range.end.getFullYear(), range.end.getMonth(), 1);
    while (cursor <= endMonth) {
      const { key, label } = formatBucketKeyAndLabel(cursor, 'monthly');
      buckets.set(key, { label, income: 0, expenses: 0 });
      cursor.setMonth(cursor.getMonth() + 1);
    }
  } else {
    const cursor = startOfWeek(range.start);
    const endWeek = startOfWeek(range.end);
    while (cursor <= endWeek) {
      const { key, label } = formatBucketKeyAndLabel(cursor, 'weekly');
      buckets.set(key, { label, income: 0, expenses: 0 });
      cursor.setDate(cursor.getDate() + 7);
    }
  }

  for (const tx of transactions) {
    if (!isCompletedTransaction(tx) || isTransferTransaction(tx)) continue;
    const occurred = timestampToDate(tx.occurredAt);
    if (!isWithinRange(occurred, range)) continue;

    const { key, label } = formatBucketKeyAndLabel(occurred, granularity);
    const bucket = buckets.get(key) ?? { label, income: 0, expenses: 0 };

    if (tx.type === 'income') {
      bucket.income += tx.isRefund ? -tx.amount : tx.amount;
    } else if (tx.type === 'expense') {
      bucket.expenses += tx.isRefund ? -tx.amount : tx.amount;
    }

    buckets.set(key, bucket);
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, item]) => {
      const income = Math.max(0, Number(item.income.toFixed(2)));
      const expenses = Math.max(0, Number(item.expenses.toFixed(2)));
      return {
        key,
        label: item.label,
        income,
        expenses,
        net: Number((income - expenses).toFixed(2)),
      };
    });
}

export function buildSpendingBreakdown(
  transactions: readonly Transaction[],
  categories: readonly Category[],
  period: DashboardPeriod,
  referenceDate = new Date()
): SpendingBreakdownItem[] {
  const { current: currentRange, previous: previousRange } = getPeriodRanges(
    period,
    referenceDate
  );
  const categoryMap = new Map(categories.map((cat) => [cat.id, cat]));

  const currentTotals = new Map<string, number>();
  const previousTotals = new Map<string, number>();

  for (const tx of transactions) {
    if (!isCompletedTransaction(tx) || tx.type !== 'expense') continue;
    const occurred = timestampToDate(tx.occurredAt);
    const delta = tx.isRefund ? -tx.amount : tx.amount;

    if (isWithinRange(occurred, currentRange)) {
      currentTotals.set(
        tx.categoryId,
        (currentTotals.get(tx.categoryId) ?? 0) + delta
      );
    } else if (isWithinRange(occurred, previousRange)) {
      previousTotals.set(
        tx.categoryId,
        (previousTotals.get(tx.categoryId) ?? 0) + delta
      );
    }
  }

  const positiveEntries = Array.from(currentTotals.entries())
    .map(([categoryId, raw]) => [categoryId, Math.max(0, raw)] as const)
    .filter(([, total]) => total > 0);

  const grandTotal = positiveEntries.reduce((sum, [, total]) => sum + total, 0);

  return positiveEntries
    .map(([categoryId, total]) => {
      const category = categoryMap.get(categoryId);
      const prev = Math.max(0, previousTotals.get(categoryId) ?? 0);
      const changePct =
        prev > 0.001
          ? Number((((total - prev) / prev) * 100).toFixed(1))
          : null;
      return {
        categoryId,
        name: category?.name ?? 'Other',
        color: category?.color ?? '#64748B',
        total: Number(total.toFixed(2)),
        sharePct:
          grandTotal > 0 ? Number(((total / grandTotal) * 100).toFixed(1)) : 0,
        previousTotal: Number(prev.toFixed(2)),
        changePct,
      };
    })
    .sort((a, b) => b.total - a.total);
}

export function getBudgetThresholdStatus(pct: number): BudgetThresholdStatus {
  if (pct > 100) return 'over';
  if (pct >= 90) return 'warning90';
  if (pct >= 75) return 'warning75';
  return 'ok';
}

export function buildBudgetPerformance(
  budgets: readonly Budget[],
  transactions: readonly Transaction[],
  categories: readonly Category[],
  monthKey: string
): BudgetPerformanceItem[] {
  const categoryMap = new Map(categories.map((cat) => [cat.id, cat]));

  return budgets
    .filter((b) => b.monthKey === monthKey)
    .map((budget) => {
      const category = categoryMap.get(budget.categoryId);
      const spentRaw = transactions
        .filter((tx) => {
          if (!isCompletedTransaction(tx) || tx.type !== 'expense') return false;
          if (tx.categoryId !== budget.categoryId) return false;
          const d = timestampToDate(tx.occurredAt);
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
          return key === budget.monthKey;
        })
        .reduce((sum, tx) => sum + (tx.isRefund ? -tx.amount : tx.amount), 0);

      const spent = Math.max(0, Number(spentRaw.toFixed(2)));
      const remaining = Number((budget.limitAmount - spent).toFixed(2));
      const percentUsed =
        budget.limitAmount > 0
          ? Number(((spent / budget.limitAmount) * 100).toFixed(1))
          : 0;

      return {
        budget,
        categoryName: category?.name ?? 'Category',
        categoryColor: category?.color ?? '#64748B',
        spent,
        remaining,
        percentUsed,
        status: getBudgetThresholdStatus(percentUsed),
      };
    })
    .sort((a, b) => b.percentUsed - a.percentUsed);
}

export function buildSavingsGoalsSummary(
  goals: readonly SavingsGoal[]
): SavingsGoalsSummary {
  const activeGoals = goals.filter((g) => g.isActive);
  const items: SavingsGoalSummaryItem[] = activeGoals.map((goal) => {
    const remaining = Math.max(
      0,
      Number((goal.targetAmount - goal.currentAmount).toFixed(2))
    );
    const completionPct =
      goal.targetAmount > 0
        ? Math.min(
            100,
            Number(((goal.currentAmount / goal.targetAmount) * 100).toFixed(1))
          )
        : 0;
    return { goal, remaining, completionPct };
  });

  const totalSaved = Number(
    activeGoals.reduce((sum, g) => sum + g.currentAmount, 0).toFixed(2)
  );
  const totalTarget = Number(
    activeGoals.reduce((sum, g) => sum + g.targetAmount, 0).toFixed(2)
  );
  const overallCompletionPct =
    totalTarget > 0
      ? Math.min(100, Number(((totalSaved / totalTarget) * 100).toFixed(1)))
      : 0;

  return { items, totalSaved, totalTarget, overallCompletionPct };
}

export function toMonthlyEquivalent(
  amount: number,
  frequency: RecurringFrequency
): number {
  switch (frequency) {
    case 'weekly':
      return amount * (52 / 12);
    case 'biweekly':
      return amount * (26 / 12);
    case 'monthly':
      return amount;
    case 'quarterly':
      return amount / 3;
    case 'yearly':
      return amount / 12;
  }
}

export function calculateMonthlyRecurringExpenses(
  recurring: readonly RecurringTransaction[]
): number {
  return Number(
    recurring
      .filter((r) => r.isActive && r.type === 'expense')
      .reduce((sum, r) => sum + toMonthlyEquivalent(r.amount, r.frequency), 0)
      .toFixed(2)
  );
}

export function buildUpcomingObligations(
  recurring: readonly RecurringTransaction[],
  transactions: readonly Transaction[],
  categories: readonly Category[],
  accounts: readonly Account[]
): UpcomingObligationItem[] {
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const accountMap = new Map(accounts.map((a) => [a.id, a]));

  const items: UpcomingObligationItem[] = [];

  for (const r of recurring) {
    if (!r.isActive) continue;
    const cat = categoryMap.get(r.categoryId);
    const acc = r.accountId ? accountMap.get(r.accountId) : undefined;
    items.push({
      id: r.id,
      source: 'recurring',
      description: r.description,
      type: r.type,
      amount: r.amount,
      currency: r.currency,
      dueDate: timestampToDate(r.nextDueDate),
      categoryName: cat?.name ?? 'Uncategorized',
      categoryColor: cat?.color ?? '#64748B',
      accountName: acc?.name ?? null,
      frequency: r.frequency,
    });
  }

  for (const tx of transactions) {
    if (!isScheduledTransaction(tx) || isTransferTransaction(tx)) continue;
    const cat = categoryMap.get(tx.categoryId);
    const acc = accountMap.get(tx.accountId);
    items.push({
      id: tx.id,
      source: 'scheduled',
      description: tx.description,
      type: tx.type === 'income' ? 'income' : 'expense',
      amount: tx.amount,
      currency: tx.currency,
      dueDate: timestampToDate(tx.occurredAt),
      categoryName: cat?.name ?? 'Uncategorized',
      categoryColor: cat?.color ?? '#64748B',
      accountName: acc?.name ?? null,
      frequency: null,
    });
  }

  return items.sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());
}

/**
 * Generates concise, strictly data-driven financial observations.
 * Returns an empty array when there is insufficient user data.
 */
export function generateFinancialInsights(params: {
  overview: FinancialOverview;
  spendingBreakdown: readonly SpendingBreakdownItem[];
  budgetPerformance: readonly BudgetPerformanceItem[];
  monthlyRecurringExpenses: number;
  hasTransactions: boolean;
}): FinancialInsight[] {
  const {
    overview,
    spendingBreakdown,
    budgetPerformance,
    monthlyRecurringExpenses,
    hasTransactions,
  } = params;

  if (!hasTransactions && budgetPerformance.length === 0) {
    return [];
  }

  const insights: FinancialInsight[] = [];

  // 1. Over-budget / near-limit budgets (actionable first)
  for (const item of budgetPerformance) {
    if (item.status === 'over') {
      insights.push({
        id: `budget-over-${item.budget.id}`,
        title: `${item.budget.name} budget exceeded`,
        detail: `Spending reached ${item.percentUsed.toFixed(0)}% of your limit.`,
        tone: 'warning',
      });
    } else if (item.status === 'warning90') {
      insights.push({
        id: `budget-90-${item.budget.id}`,
        title: `${item.budget.name} is above 90%`,
        detail: `Only ${(100 - item.percentUsed).toFixed(0)}% of the allocated budget remains.`,
        tone: 'warning',
      });
    }
  }

  // 2. Category spending spike vs previous period
  const spikedCategory = spendingBreakdown.find(
    (c) => c.changePct !== null && c.changePct >= 20 && c.total >= 25
  );
  if (spikedCategory && spikedCategory.changePct !== null) {
    insights.push({
      id: `cat-spike-${spikedCategory.categoryId}`,
      title: `${spikedCategory.name} spending increased`,
      detail: `Up ${spikedCategory.changePct.toFixed(1)}% compared with the previous period.`,
      tone: 'warning',
    });
  }

  // 3. Savings rate trend
  if (overview.savingsRate !== null && overview.savingsRateDelta !== null) {
    if (overview.savingsRateDelta >= 2) {
      insights.push({
        id: 'savings-rate-up',
        title: 'Savings rate improved',
        detail: `Increased by ${overview.savingsRateDelta.toFixed(1)} percentage points vs. the previous period.`,
        tone: 'positive',
      });
    } else if (overview.savingsRateDelta <= -5) {
      insights.push({
        id: 'savings-rate-down',
        title: 'Savings rate declined',
        detail: `Down ${Math.abs(overview.savingsRateDelta).toFixed(1)} percentage points vs. the previous period.`,
        tone: 'warning',
      });
    }
  }

  // 4. Net cash flow balance check
  if (overview.income.current > 0 || overview.expenses.current > 0) {
    if (overview.netCashFlow.current > 0) {
      insights.push({
        id: 'cashflow-positive',
        title: 'Income exceeds expenses',
        detail:
          overview.savingsRate !== null
            ? `You retained ${overview.savingsRate.toFixed(1)}% of income in this period.`
            : 'Completed cash flow is positive for the selected period.',
        tone: 'positive',
      });
    } else if (overview.netCashFlow.current < 0) {
      insights.push({
        id: 'cashflow-negative',
        title: 'Expenses exceed income',
        detail: 'Outflows are higher than inflows in the selected reporting period.',
        tone: 'warning',
      });
    }
  }

  // 5. Spending concentration in top category
  const topCategory = spendingBreakdown[0];
  if (topCategory && topCategory.sharePct >= 35 && spendingBreakdown.length >= 2) {
    insights.push({
      id: 'concentration-top',
      title: `Spending concentrated in ${topCategory.name}`,
      detail: `${topCategory.name} accounts for ${topCategory.sharePct.toFixed(1)}% of expenses in this period.`,
      tone: 'neutral',
    });
  }

  // 6. Recurring expenses share
  if (monthlyRecurringExpenses > 0 && overview.expenses.current > 0) {
    const share = (monthlyRecurringExpenses / overview.expenses.current) * 100;
    if (share >= 40) {
      insights.push({
        id: 'recurring-share',
        title: 'High fixed recurring share',
        detail: `Active recurring expenses equal roughly ${share.toFixed(0)}% of current period spending.`,
        tone: 'neutral',
      });
    }
  }

  return insights.slice(0, 5);
}
