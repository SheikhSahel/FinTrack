'use client';

import {
  collection,
  deleteField,
  doc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  where,
} from 'firebase/firestore';
import { getFirebaseServices } from '@/lib/firebase/client';
import { handleFirestoreError, OperationType } from '@/lib/firebase/errors';
import {
  collectTransactionAccountIds,
  computeReconciliationDeltas,
  roundCurrency,
  validateTransferAccounts,
  type BalanceEffectTransaction,
} from '@/lib/finance/transfers';
import { createTransactionSchema } from '@/lib/validation';
import type {
  Account,
  CreateTransactionInput,
  SupportedCurrency,
  Transaction,
  UpdateTransactionInput,
} from '@/types';
import {
  accountDocPath,
  assertValidUid,
  transactionDocPath,
  transactionsCollectionPath,
} from './paths';

function requireUid(): string {
  const uid = getFirebaseServices().auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Authentication required to access transactions.');
  }
  return assertValidUid(uid);
}

function getTimeMillis(value: unknown): number {
  if (
    value &&
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as { toMillis: unknown }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function toBalanceEffect(tx: Transaction): BalanceEffectTransaction {
  return {
    accountId: tx.accountId,
    destinationAccountId: tx.destinationAccountId,
    type: tx.type,
    status: tx.status,
    isRefund: tx.isRefund,
    amount: tx.amount,
    currency: tx.currency,
  };
}

export async function listTransactions(maxItems = 100): Promise<Transaction[]> {
  const uid = requireUid();
  const path = transactionsCollectionPath(uid);
  const { db } = getFirebaseServices();

  try {
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      limit(Math.min(Math.max(1, maxItems), 100))
    );
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((item) => item.data() as Transaction)
      .sort((a, b) => getTimeMillis(b.occurredAt) - getTimeMillis(a.occurredAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Atomically creates a transaction (income, expense, or account-to-account transfer)
 * and applies the corresponding account balance adjustments inside a single Firestore transaction.
 */
export async function createTransaction(
  input: CreateTransactionInput
): Promise<string> {
  const uid = requireUid();
  const validated = createTransactionSchema.parse(input);
  const { db } = getFirebaseServices();
  const colRef = collection(db, transactionsCollectionPath(uid));
  const docRef = doc(colRef);
  const path = transactionDocPath(uid, docRef.id);

  const nextEffect: BalanceEffectTransaction = {
    accountId: validated.accountId,
    destinationAccountId:
      validated.type === 'transfer' ? validated.destinationAccountId : undefined,
    type: validated.type,
    status: validated.status ?? 'completed',
    isRefund: validated.type === 'transfer' ? false : validated.isRefund,
    amount: validated.amount,
    currency: validated.currency,
  };

  const payload: Record<string, unknown> = {
    id: docRef.id,
    userId: uid,
    accountId: validated.accountId,
    categoryId: validated.categoryId,
    type: validated.type,
    amount: validated.amount,
    currency: validated.currency,
    description: validated.description,
    occurredAt: Timestamp.fromDate(validated.occurredAt),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (nextEffect.destinationAccountId) {
    payload.destinationAccountId = nextEffect.destinationAccountId;
  }
  if (validated.status) {
    payload.status = validated.status;
  }
  if (validated.type !== 'transfer' && validated.isRefund !== undefined) {
    payload.isRefund = validated.isRefund;
  }
  if (validated.notes && validated.notes.length > 0) {
    payload.notes = validated.notes;
  }

  try {
    await runTransaction(db, async (tx) => {
      const accountIds = collectTransactionAccountIds(nextEffect);
      const accountDocs = new Map<string, Account>();
      const accountCurrencies = new Map<string, SupportedCurrency>();

      // All reads MUST execute before any writes in Firestore transactions.
      for (const accountId of accountIds) {
        const snap = await tx.get(doc(db, accountDocPath(uid, accountId)));
        if (!snap.exists()) {
          throw new Error('Selected account could not be found.');
        }
        const data = snap.data() as Account;
        if (data.userId !== uid) {
          throw new Error('Unauthorized account reference.');
        }
        accountDocs.set(accountId, data);
        accountCurrencies.set(accountId, data.currency);
      }

      validateTransferAccounts(nextEffect, accountCurrencies, {
        requireDestination: true,
      });

      const deltas = computeReconciliationDeltas(
        null,
        nextEffect,
        accountCurrencies
      );

      tx.set(docRef, payload);

      for (const [accountId, delta] of deltas.entries()) {
        const account = accountDocs.get(accountId);
        if (!account) continue;
        tx.update(doc(db, accountDocPath(uid, accountId)), {
          balance: roundCurrency(account.balance + delta),
          updatedAt: serverTimestamp(),
        });
      }
    });

    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Atomically updates a transaction and reconciles all affected account balances
 * (reversing the previous effect and applying the new effect in one commit).
 * Supports legacy transfers without destinationAccountId and clearing fields safely.
 */
export async function updateTransaction(
  transactionId: string,
  input: UpdateTransactionInput
): Promise<void> {
  const uid = requireUid();
  const path = transactionDocPath(uid, transactionId);
  const { db } = getFirebaseServices();
  const txRef = doc(db, path);

  try {
    await runTransaction(db, async (tx) => {
      const txSnap = await tx.get(txRef);
      if (!txSnap.exists()) {
        throw new Error('Transaction could not be found.');
      }
      const existing = txSnap.data() as Transaction;
      if (existing.userId !== uid) {
        throw new Error('Unauthorized transaction update.');
      }

      const nextType = input.type ?? existing.type;
      const nextDestination =
        nextType !== 'transfer'
          ? undefined
          : input.destinationAccountId === null
            ? undefined
            : input.destinationAccountId !== undefined
              ? input.destinationAccountId
              : existing.destinationAccountId;

      const nextEffect: BalanceEffectTransaction = {
        accountId: input.accountId ?? existing.accountId,
        destinationAccountId: nextDestination,
        type: nextType,
        status: input.status ?? existing.status ?? 'completed',
        isRefund:
          nextType === 'transfer'
            ? false
            : input.isRefund !== undefined
              ? input.isRefund
              : existing.isRefund,
        amount: input.amount ?? existing.amount,
        currency: input.currency ?? existing.currency,
      };

      const prevEffect = toBalanceEffect(existing);
      const uniqueAccountIds = Array.from(
        new Set([
          ...collectTransactionAccountIds(prevEffect),
          ...collectTransactionAccountIds(nextEffect),
        ])
      );

      const accountDocs = new Map<string, Account>();
      const accountCurrencies = new Map<string, SupportedCurrency>();

      for (const accountId of uniqueAccountIds) {
        const snap = await tx.get(doc(db, accountDocPath(uid, accountId)));
        if (!snap.exists()) {
          // If an old account was deleted, skip it gracefully when reversing; validate new refs below.
          if (
            accountId === nextEffect.accountId ||
            accountId === nextEffect.destinationAccountId
          ) {
            throw new Error('Selected account could not be found.');
          }
          continue;
        }
        const data = snap.data() as Account;
        if (data.userId !== uid) {
          throw new Error('Unauthorized account reference.');
        }
        accountDocs.set(accountId, data);
        accountCurrencies.set(accountId, data.currency);
      }

      // Preserve legacy transfers without destinationAccountId while validating all complete transfers.
      validateTransferAccounts(nextEffect, accountCurrencies, {
        requireDestination: false,
      });

      const deltas = computeReconciliationDeltas(
        prevEffect,
        nextEffect,
        accountCurrencies
      );

      const updates: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (input.accountId !== undefined) updates.accountId = input.accountId;
      if (input.categoryId !== undefined) updates.categoryId = input.categoryId;
      if (input.type !== undefined) updates.type = input.type;
      if (input.status !== undefined) updates.status = input.status;
      if (input.amount !== undefined) updates.amount = input.amount;
      if (input.currency !== undefined) updates.currency = input.currency;
      if (input.description !== undefined) {
        updates.description = input.description.trim();
      }
      if (input.notes !== undefined) updates.notes = input.notes.trim();
      if (input.occurredAt !== undefined) {
        updates.occurredAt = Timestamp.fromDate(input.occurredAt);
      }

      if (nextType === 'transfer') {
        if (input.destinationAccountId === null) {
          updates.destinationAccountId = deleteField();
        } else if (input.destinationAccountId !== undefined) {
          updates.destinationAccountId = input.destinationAccountId;
        }
        if (existing.isRefund || input.isRefund !== undefined) {
          updates.isRefund = false;
        }
      } else {
        if (existing.destinationAccountId !== undefined) {
          updates.destinationAccountId = deleteField();
        }
        if (input.isRefund !== undefined) {
          updates.isRefund = input.isRefund;
        }
      }

      tx.update(txRef, updates);

      for (const [accountId, delta] of deltas.entries()) {
        const account = accountDocs.get(accountId);
        if (!account) continue;
        tx.update(doc(db, accountDocPath(uid, accountId)), {
          balance: roundCurrency(account.balance + delta),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Atomically deletes a transaction and reverses its balance effect on all linked accounts.
 */
export async function deleteTransaction(transactionId: string): Promise<void> {
  const uid = requireUid();
  const path = transactionDocPath(uid, transactionId);
  const { db } = getFirebaseServices();
  const txRef = doc(db, path);

  try {
    await runTransaction(db, async (tx) => {
      const txSnap = await tx.get(txRef);
      if (!txSnap.exists()) return;

      const existing = txSnap.data() as Transaction;
      if (existing.userId !== uid) {
        throw new Error('Unauthorized transaction deletion.');
      }

      const prevEffect = toBalanceEffect(existing);
      const accountIds = collectTransactionAccountIds(prevEffect);
      const accountDocs = new Map<string, Account>();
      const accountCurrencies = new Map<string, SupportedCurrency>();

      for (const accountId of accountIds) {
        const snap = await tx.get(doc(db, accountDocPath(uid, accountId)));
        if (!snap.exists()) continue;
        const data = snap.data() as Account;
        if (data.userId !== uid) continue;
        accountDocs.set(accountId, data);
        accountCurrencies.set(accountId, data.currency);
      }

      const deltas = computeReconciliationDeltas(
        prevEffect,
        null,
        accountCurrencies
      );

      tx.delete(txRef);

      for (const [accountId, delta] of deltas.entries()) {
        const account = accountDocs.get(accountId);
        if (!account) continue;
        tx.update(doc(db, accountDocPath(uid, accountId)), {
          balance: roundCurrency(account.balance + delta),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
