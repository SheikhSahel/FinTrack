import type { SupportedCurrency } from '@/types';

/**
 * Currency configuration & honest multi-currency reporting helper.
 *
 * FinTrack currently stores each record in its native ISO 4217 currency and does
 * NOT connect to a live FX rate provider. To avoid fabricating or misstating
 * financial totals, this module never invents silent exchange rates; instead it
 * detects mixed-currency datasets and filters cleanly by reporting currency.
 */
export const HAS_LIVE_FX_RATES = false;

export interface CurrencyAnalysis {
  availableCurrencies: SupportedCurrency[];
  isMixedCurrency: boolean;
  excludedCount: number;
}

export function collectCurrencies(
  items: ReadonlyArray<{ currency: SupportedCurrency }>,
  baseCurrency: SupportedCurrency
): SupportedCurrency[] {
  const seen = new Set<SupportedCurrency>([baseCurrency]);
  for (const item of items) {
    seen.add(item.currency);
  }
  return Array.from(seen);
}

export function analyzeCurrencies<T extends { currency: SupportedCurrency }>(
  items: readonly T[],
  baseCurrency: SupportedCurrency,
  selectedCurrency: SupportedCurrency | 'all'
): CurrencyAnalysis {
  const availableCurrencies = collectCurrencies(items, baseCurrency);
  const distinctInItems = new Set(items.map((i) => i.currency));
  const isMixedCurrency = distinctInItems.size > 1;
  const excludedCount =
    selectedCurrency === 'all'
      ? 0
      : items.filter((item) => item.currency !== selectedCurrency).length;

  return {
    availableCurrencies,
    isMixedCurrency,
    excludedCount,
  };
}

export function filterByCurrency<T extends { currency: SupportedCurrency }>(
  items: readonly T[],
  selectedCurrency: SupportedCurrency | 'all'
): T[] {
  if (selectedCurrency === 'all') return [...items];
  return items.filter((item) => item.currency === selectedCurrency);
}
