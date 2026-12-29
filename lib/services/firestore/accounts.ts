'use client';

import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
  deleteDoc,
  where,
  serverTimestamp,
} from 'firebase/firestore';
import { getFirebaseServices } from '@/lib/firebase/client';
import { handleFirestoreError, OperationType } from '@/lib/firebase/errors';
import { createAccountSchema, SCHEMA_LIMITS } from '@/lib/validation';
import type {
  Account,
  CreateAccountInput,
  UpdateAccountInput,
} from '@/types';
import {
  accountDocPath,
  accountsCollectionPath,
  assertValidUid,
} from './paths';

function requireUid(): string {
  const uid = getFirebaseServices().auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Authentication required to access accounts.');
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

export async function listAccounts(maxItems = 50): Promise<Account[]> {
  const uid = requireUid();
  const path = accountsCollectionPath(uid);
  const { db } = getFirebaseServices();

  try {
    // Sort in memory to avoid requiring a composite index with where('userId', '==', uid).
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      limit(Math.min(Math.max(1, maxItems), 100))
    );
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((item) => item.data() as Account)
      .sort((a, b) => getTimeMillis(b.createdAt) - getTimeMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createAccount(input: CreateAccountInput): Promise<string> {
  const uid = requireUid();
  const validated = createAccountSchema.parse(input);
  const { db } = getFirebaseServices();
  const colRef = collection(db, accountsCollectionPath(uid));
  const docRef = doc(colRef);
  const path = accountDocPath(uid, docRef.id);

  const payload: Record<string, unknown> = {
    id: docRef.id,
    userId: uid,
    name: validated.name,
    type: validated.type,
    balance: validated.balance,
    currency: validated.currency,
    isArchived: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (validated.institution && validated.institution.length > 0) {
    payload.institution = validated.institution;
  }

  try {
    await setDoc(docRef, payload);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAccountMetadata(
  accountId: string,
  input: Pick<UpdateAccountInput, 'name' | 'type' | 'institution' | 'currency'>
): Promise<void> {
  const uid = requireUid();
  const path = accountDocPath(uid, accountId);
  const { db } = getFirebaseServices();

  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (input.name !== undefined) {
    updates.name = input.name.trim().slice(0, SCHEMA_LIMITS.accountName.max);
  }
  if (input.type !== undefined) updates.type = input.type;
  if (input.institution !== undefined) {
    updates.institution = input.institution
      .trim()
      .slice(0, SCHEMA_LIMITS.institution.max);
  }
  if (input.currency !== undefined) updates.currency = input.currency;

  try {
    await updateDoc(doc(db, path), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateAccountBalance(
  accountId: string,
  balance: number
): Promise<void> {
  const uid = requireUid();
  if (
    !Number.isFinite(balance) ||
    balance < SCHEMA_LIMITS.balance.min ||
    balance > SCHEMA_LIMITS.balance.max
  ) {
    throw new Error('Balance must be a valid number within allowed limits.');
  }
  const path = accountDocPath(uid, accountId);
  const { db } = getFirebaseServices();

  try {
    await updateDoc(doc(db, path), {
      balance,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setAccountArchived(
  accountId: string,
  isArchived: boolean
): Promise<void> {
  const uid = requireUid();
  const path = accountDocPath(uid, accountId);
  const { db } = getFirebaseServices();

  try {
    await updateDoc(doc(db, path), {
      isArchived,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAccount(accountId: string): Promise<void> {
  const uid = requireUid();
  const path = accountDocPath(uid, accountId);
  const { db } = getFirebaseServices();

  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
