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
import { createBudgetSchema } from '@/lib/validation';
import type { Budget, CreateBudgetInput, UpdateBudgetInput } from '@/types';
import {
  assertValidUid,
  budgetDocPath,
  budgetsCollectionPath,
} from './paths';

function requireUid(): string {
  const uid = getFirebaseServices().auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Authentication required to access budgets.');
  }
  return assertValidUid(uid);
}

export async function listBudgets(maxItems = 50): Promise<Budget[]> {
  const uid = requireUid();
  const path = budgetsCollectionPath(uid);
  const { db } = getFirebaseServices();

  try {
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      limit(Math.min(Math.max(1, maxItems), 100))
    );
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((item) => item.data() as Budget)
      .sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createBudget(input: CreateBudgetInput): Promise<string> {
  const uid = requireUid();
  const validated = createBudgetSchema.parse(input);
  const { db } = getFirebaseServices();
  const colRef = collection(db, budgetsCollectionPath(uid));
  const docRef = doc(colRef);
  const path = budgetDocPath(uid, docRef.id);

  const payload = {
    id: docRef.id,
    userId: uid,
    categoryId: validated.categoryId,
    name: validated.name,
    limitAmount: validated.limitAmount,
    currency: validated.currency,
    period: validated.period,
    monthKey: validated.monthKey,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(docRef, payload);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateBudget(
  budgetId: string,
  input: UpdateBudgetInput
): Promise<void> {
  const uid = requireUid();
  const path = budgetDocPath(uid, budgetId);
  const { db } = getFirebaseServices();

  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (input.categoryId !== undefined) updates.categoryId = input.categoryId;
  if (input.name !== undefined) updates.name = input.name.trim();
  if (input.limitAmount !== undefined) updates.limitAmount = input.limitAmount;
  if (input.currency !== undefined) updates.currency = input.currency;
  if (input.period !== undefined) updates.period = input.period;
  if (input.monthKey !== undefined) updates.monthKey = input.monthKey;

  try {
    await updateDoc(doc(db, path), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBudget(budgetId: string): Promise<void> {
  const uid = requireUid();
  const path = budgetDocPath(uid, budgetId);
  const { db } = getFirebaseServices();

  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
