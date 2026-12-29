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
import { createSavingsGoalSchema, SCHEMA_LIMITS } from '@/lib/validation';
import type {
  CreateSavingsGoalInput,
  SavingsGoal,
  UpdateSavingsGoalInput,
} from '@/types';
import {
  assertValidUid,
  savingsGoalDocPath,
  savingsGoalsCollectionPath,
} from './paths';

function requireUid(): string {
  const uid = getFirebaseServices().auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Authentication required to access savings goals.');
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

export async function listSavingsGoals(maxItems = 50): Promise<SavingsGoal[]> {
  const uid = requireUid();
  const path = savingsGoalsCollectionPath(uid);
  const { db } = getFirebaseServices();

  try {
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      limit(Math.min(Math.max(1, maxItems), 100))
    );
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((item) => item.data() as SavingsGoal)
      .sort((a, b) => {
        if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
        return getTimeMillis(a.targetDate) - getTimeMillis(b.targetDate);
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSavingsGoal(
  input: CreateSavingsGoalInput
): Promise<string> {
  const uid = requireUid();
  const validated = createSavingsGoalSchema.parse(input);
  const { db } = getFirebaseServices();
  const colRef = collection(db, savingsGoalsCollectionPath(uid));
  const docRef = doc(colRef);
  const path = savingsGoalDocPath(uid, docRef.id);

  const payload: Record<string, unknown> = {
    id: docRef.id,
    userId: uid,
    name: validated.name,
    targetAmount: validated.targetAmount,
    currentAmount: validated.currentAmount,
    currency: validated.currency,
    isActive: validated.isActive ?? true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (validated.targetDate) {
    payload.targetDate = Timestamp.fromDate(validated.targetDate);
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

export async function updateSavingsGoal(
  goalId: string,
  input: UpdateSavingsGoalInput
): Promise<void> {
  const uid = requireUid();
  const path = savingsGoalDocPath(uid, goalId);
  const { db } = getFirebaseServices();

  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (input.name !== undefined) {
    updates.name = input.name.trim().slice(0, SCHEMA_LIMITS.goalName.max);
  }
  if (input.targetAmount !== undefined) updates.targetAmount = input.targetAmount;
  if (input.currentAmount !== undefined) {
    updates.currentAmount = Math.max(0, input.currentAmount);
  }
  if (input.currency !== undefined) updates.currency = input.currency;
  if (input.targetDate === null) {
    updates.targetDate = deleteField();
  } else if (input.targetDate !== undefined) {
    updates.targetDate = Timestamp.fromDate(input.targetDate);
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

export async function deleteSavingsGoal(goalId: string): Promise<void> {
  const uid = requireUid();
  const path = savingsGoalDocPath(uid, goalId);
  const { db } = getFirebaseServices();

  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
