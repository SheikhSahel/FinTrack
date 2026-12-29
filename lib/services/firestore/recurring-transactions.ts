'use client';

import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getFirebaseServices } from '@/lib/firebase/client';
import { handleFirestoreError, OperationType } from '@/lib/firebase/errors';
import {
  createRecurringTransactionSchema,
  SCHEMA_LIMITS,
} from '@/lib/validation';
import type {
  CreateRecurringTransactionInput,
  RecurringTransaction,
  UpdateRecurringTransactionInput,
} from '@/types';
import {
  assertValidUid,
  recurringTransactionDocPath,
  recurringTransactionsCollectionPath,
} from './paths';

function requireUid(): string {
  const uid = getFirebaseServices().auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Authentication required to access recurring transactions.');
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
  return Number.MAX_SAFE_INTEGER;
}

export async function listRecurringTransactions(
  maxItems = 50
): Promise<RecurringTransaction[]> {
  const uid = requireUid();
  const path = recurringTransactionsCollectionPath(uid);
  const { db } = getFirebaseServices();

  try {
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      limit(Math.min(Math.max(1, maxItems), 100))
    );
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((item) => item.data() as RecurringTransaction)
      .sort((a, b) => {
        if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
        return getTimeMillis(a.nextDueDate) - getTimeMillis(b.nextDueDate);
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createRecurringTransaction(
  input: CreateRecurringTransactionInput
): Promise<string> {
  const uid = requireUid();
  const validated = createRecurringTransactionSchema.parse(input);
  const { db } = getFirebaseServices();
  const colRef = collection(db, recurringTransactionsCollectionPath(uid));
  const docRef = doc(colRef);
  const path = recurringTransactionDocPath(uid, docRef.id);

  const payload: Record<string, unknown> = {
    id: docRef.id,
    userId: uid,
    description: validated.description,
    amount: validated.amount,
    currency: validated.currency,
    type: validated.type,
    categoryId: validated.categoryId,
    frequency: validated.frequency,
    nextDueDate: Timestamp.fromDate(validated.nextDueDate),
    isActive: validated.isActive ?? true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (validated.accountId) {
    payload.accountId = validated.accountId;
  }
  if (validated.notes && validated.notes.length > 0) {
    payload.notes = validated.notes;
  }

  try {
    await setDoc(docRef, payload);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateRecurringTransaction(
  recurringId: string,
  input: UpdateRecurringTransactionInput
): Promise<void> {
  const uid = requireUid();
  const path = recurringTransactionDocPath(uid, recurringId);
  const { db } = getFirebaseServices();

  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (input.description !== undefined) {
    updates.description = input.description
      .trim()
      .slice(0, SCHEMA_LIMITS.description.max);
  }
  if (input.amount !== undefined) updates.amount = input.amount;
  if (input.currency !== undefined) updates.currency = input.currency;
  if (input.type !== undefined) updates.type = input.type;
  if (input.categoryId !== undefined) updates.categoryId = input.categoryId;
  if (input.accountId !== undefined) {
    updates.accountId = input.accountId ? input.accountId : deleteField();
  }
  if (input.frequency !== undefined) updates.frequency = input.frequency;
  if (input.nextDueDate !== undefined) {
    updates.nextDueDate = Timestamp.fromDate(input.nextDueDate);
  }
  if (input.isActive !== undefined) updates.isActive = input.isActive;
  if (input.notes !== undefined) {
    const trimmed = input.notes.trim().slice(0, SCHEMA_LIMITS.notes.max);
    updates.notes = trimmed.length > 0 ? trimmed : deleteField();
  }

  try {
    await updateDoc(doc(db, path), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRecurringTransaction(
  recurringId: string
): Promise<void> {
  const uid = requireUid();
  const path = recurringTransactionDocPath(uid, recurringId);
  const { db } = getFirebaseServices();

  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
