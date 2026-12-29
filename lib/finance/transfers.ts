import type {
  SupportedCurrency,
  TransactionStatus,
  TransactionType,
} from '@/types';

/**
 * Pure, framework-free financial balance & transfer reconciliation helpers.
 * Used by atomic Firestore transactions and automated unit tests alike.
 */
export interface BalanceEffectTransaction {
  accountId: string;
  destinationAccountId?: string;
  type: TransactionType;
  status?: TransactionStatus;
  isRefund?: boolean;
  amount: number;
  currency: SupportedCurrency;
}

export function roundCurrency(value: number): number {
  return Number(value.toFixed(2));
}

export function isEffectiveTransaction(
  tx: Pick<BalanceEffectTransaction, 'status'>
): boolean {
  return (tx.status ?? 'completed') === 'completed';
}

/**
 * Validates transfer invariants against the authoritative account currency map.
 * Legacy transfers without destinationAccountId remain readable/editable without throwing.
 */
export function validateTransferAccounts(
  tx: BalanceEffectTransaction,
  accountCurrencies: ReadonlyMap<string, SupportedCurrency>,
  options: { requireDestination?: boolean } = {}
): void {
  if (tx.type !== 'transfer') {
    if (tx.destinationAccountId) {
      throw new Error('Destination account is only allowed for transfers.');
    }
    return;
  }

  if (tx.isRefund) {
    throw new Error('Transfers cannot be marked as refunds.');
  }

  if (!tx.destinationAccountId) {
    if (options.requireDestination) {
      throw new Error('Select a destination account for the transfer.');
    }
    return;
  }

  if (tx.destinationAccountId === tx.accountId) {
    throw new Error('Source and destination accounts must be different.');
  }

  const sourceCurrency = accountCurrencies.get(tx.accountId);
  if (!sourceCurrency) {
    throw new Error('Source account could not be found.');
  }

  const destCurrency = accountCurrencies.get(tx.destinationAccountId);
  if (!destCurrency) {
    throw new Error('Destination account could not be found.');
  }

  if (sourceCurrency !== destCurrency || sourceCurrency !== tx.currency) {
    throw new Error(
      'Transfers currently require the source account, destination account, and transfer to use the same currency.'
    );
  }
}

/**
 * Computes the per-account signed balance adjustments contributed by a single transaction.
 * - Scheduled and cancelled transactions produce an empty map (0 impact).
 * - Completed transfers debit accountId and credit destinationAccountId equally (combined sum = 0).
 * - Legacy transfers without destinationAccountId produce 0 impact to avoid corrupting a single balance.
 * - Completed income/expense entries adjust accountId, inverted when isRefund is true.
 */
export function computeTransactionAccountDeltas(
  tx: BalanceEffectTransaction
): Map<string, number> {
  const deltas = new Map<string, number>();
  if (!isEffectiveTransaction(tx)) return deltas;
  if (!Number.isFinite(tx.amount) || tx.amount <= 0) return deltas;

  if (tx.type === 'transfer') {
    if (!tx.destinationAccountId || tx.destinationAccountId === tx.accountId) {
      return deltas;
    }
    deltas.set(tx.accountId, roundCurrency(-tx.amount));
    deltas.set(tx.destinationAccountId, roundCurrency(tx.amount));
    return deltas;
  }

  const signed = tx.type === 'income' ? tx.amount : -tx.amount;
  const effective = tx.isRefund ? -signed : signed;
  deltas.set(tx.accountId, roundCurrency(effective));
  return deltas;
}

/**
 * Computes the net idempotent per-account adjustments required to transition
 * from `prevTx` to `nextTx`, honoring matching account currencies only.
 * Zero-sum deltas are stripped so repeated identical updates perform 0 writes.
 */
export function computeReconciliationDeltas(
  prevTx: BalanceEffectTransaction | null,
  nextTx: BalanceEffectTransaction | null,
  accountCurrencies: ReadonlyMap<string, SupportedCurrency>
): Map<string, number> {
  const net = new Map<string, number>();

  if (prevTx) {
    const prevDeltas = computeTransactionAccountDeltas(prevTx);
    for (const [accountId, delta] of prevDeltas.entries()) {
      const accountCurrency = accountCurrencies.get(accountId);
      if (accountCurrency !== prevTx.currency) continue;
      net.set(accountId, roundCurrency((net.get(accountId) ?? 0) - delta));
    }
  }

  if (nextTx) {
    const nextDeltas = computeTransactionAccountDeltas(nextTx);
    for (const [accountId, delta] of nextDeltas.entries()) {
      const accountCurrency = accountCurrencies.get(accountId);
      if (accountCurrency !== nextTx.currency) continue;
      net.set(accountId, roundCurrency((net.get(accountId) ?? 0) + delta));
    }
  }

  for (const [accountId, delta] of Array.from(net.entries())) {
    if (Math.abs(delta) < 0.0001) {
      net.delete(accountId);
    }
  }

  return net;
}

/**
 * Returns every unique account ID referenced by a transaction snapshot.
 */
export function collectTransactionAccountIds(
  tx: Pick<BalanceEffectTransaction, 'accountId' | 'destinationAccountId'> | null
): string[] {
  if (!tx) return [];
  const ids = new Set<string>([tx.accountId]);
  if (tx.destinationAccountId) {
    ids.add(tx.destinationAccountId);
  }
  return Array.from(ids);
}
