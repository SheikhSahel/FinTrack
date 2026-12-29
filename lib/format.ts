import { DEFAULT_CURRENCY } from '@/lib/validation';
import type { SupportedCurrency, Transaction } from '@/types';

export function formatCurrency(
  amount: number,
  currency: SupportedCurrency = DEFAULT_CURRENCY,
  options?: { compact?: boolean; showSign?: boolean }
): string {
  const absAmount = Math.abs(amount);
  const locale = currency === 'BDT' ? 'en-BD' : 'en-US';
  const rawFormatted = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    ...(currency === 'BDT' ? { currencyDisplay: 'narrowSymbol' as const } : {}),
    notation: options?.compact && absAmount >= 10_000 ? 'compact' : 'standard',
    maximumFractionDigits: currency === 'JPY' ? 0 : options?.compact ? 1 : 2,
    minimumFractionDigits: currency === 'JPY' ? 0 : options?.compact ? 0 : 2,
  }).format(amount);

  // Older browser ICU builds may emit "BDT " instead of "৳" even with narrowSymbol.
  const formatted =
    currency === 'BDT'
      ? rawFormatted.replace(/^(-?)BDT[\s\u00A0]*/, '$1৳')
      : rawFormatted;

  if (options?.showSign && amount > 0) {
    return `+${formatted}`;
  }
  return formatted;
}

export function timestampToDate(value: unknown): Date {
  if (value instanceof Date) return value;
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as { toDate: unknown }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate();
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

export function formatShortDate(value: unknown): string {
  const date = timestampToDate(value);
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDateInputValue(value: Date): string {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getMonthKeyFromDate(value: unknown): string {
  const date = timestampToDate(value);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (!Number.isFinite(year) || !Number.isFinite(month)) return monthKey;
  const date = new Date(year, month - 1, 1);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function getRecentMonthKeys(count = 6): string[] {
  const now = new Date();
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    keys.push(`${year}-${month}`);
  }
  return keys;
}

function escapeCsvCell(value: string): string {
  // Neutralize spreadsheet formula prefixes (CWE-1236) before quoting.
  const trimmed = value.replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function exportTransactionsToCsv(
  transactions: Transaction[],
  accountNames: Map<string, string>,
  categoryNames: Map<string, string>
): void {
  const headers = [
    'Date',
    'Description',
    'Type',
    'Amount',
    'Currency',
    'Account',
    'Category',
    'Notes',
  ];

  const rows = transactions.map((tx) => [
    formatDateInputValue(timestampToDate(tx.occurredAt)),
    tx.description,
    tx.type,
    tx.amount.toFixed(2),
    tx.currency,
    accountNames.get(tx.accountId) ?? tx.accountId,
    categoryNames.get(tx.categoryId) ?? tx.categoryId,
    tx.notes ?? '',
  ]);

  const csvContent = [headers, ...rows]
    .map((row) => row.map((cell) => escapeCsvCell(String(cell))).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `fintrack-transactions-${getCurrentMonthKey()}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
