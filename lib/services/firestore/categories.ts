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
  writeBatch,
  serverTimestamp,
} from 'firebase/firestore';
import { getFirebaseServices } from '@/lib/firebase/client';
import { handleFirestoreError, OperationType } from '@/lib/firebase/errors';
import { createCategorySchema } from '@/lib/validation';
import type {
  Category,
  CreateCategoryInput,
  UpdateCategoryInput,
} from '@/types';
import {
  assertValidUid,
  categoriesCollectionPath,
  categoryDocPath,
} from './paths';

function requireUid(): string {
  const uid = getFirebaseServices().auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Authentication required to access categories.');
  }
  return assertValidUid(uid);
}

export const STARTER_CATEGORIES: readonly CreateCategoryInput[] = [
  { name: 'Salary', type: 'income', color: '#10B981', icon: 'briefcase', isDefault: true },
  { name: 'Freelance', type: 'income', color: '#14B8A6', icon: 'laptop', isDefault: true },
  { name: 'Housing', type: 'expense', color: '#3B82F6', icon: 'home', isDefault: true },
  { name: 'Groceries', type: 'expense', color: '#F59E0B', icon: 'shopping-cart', isDefault: true },
  { name: 'Dining', type: 'expense', color: '#F97316', icon: 'utensils', isDefault: true },
  { name: 'Transport', type: 'expense', color: '#8B5CF6', icon: 'car', isDefault: true },
  { name: 'Utilities', type: 'expense', color: '#06B6D4', icon: 'zap', isDefault: true },
  { name: 'Healthcare', type: 'expense', color: '#EC4899', icon: 'heart', isDefault: true },
] as const;

export async function listCategories(maxItems = 100): Promise<Category[]> {
  const uid = requireUid();
  const path = categoriesCollectionPath(uid);
  const { db } = getFirebaseServices();

  try {
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      limit(Math.min(Math.max(1, maxItems), 100))
    );
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((item) => item.data() as Category)
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCategory(
  input: CreateCategoryInput
): Promise<string> {
  const uid = requireUid();
  const validated = createCategorySchema.parse(input);
  const { db } = getFirebaseServices();
  const colRef = collection(db, categoriesCollectionPath(uid));
  const docRef = doc(colRef);
  const path = categoryDocPath(uid, docRef.id);

  const payload: Record<string, unknown> = {
    id: docRef.id,
    userId: uid,
    name: validated.name,
    type: validated.type,
    color: validated.color,
    isDefault: validated.isDefault,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (validated.icon && validated.icon.length > 0) {
    payload.icon = validated.icon;
  }

  try {
    await setDoc(docRef, payload);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Explicit user-triggered helper that creates starter income & expense categories
 * in a single batch (<= 8 documents). Never call automatically on mount.
 */
export async function createStarterCategories(): Promise<number> {
  const uid = requireUid();
  const colPath = categoriesCollectionPath(uid);
  const { db } = getFirebaseServices();
  const colRef = collection(db, colPath);
  const batch = writeBatch(db);

  for (const cat of STARTER_CATEGORIES) {
    const docRef = doc(colRef);
    const payload: Record<string, unknown> = {
      id: docRef.id,
      userId: uid,
      name: cat.name,
      type: cat.type,
      color: cat.color,
      isDefault: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (cat.icon) {
      payload.icon = cat.icon;
    }
    batch.set(docRef, payload);
  }

  try {
    await batch.commit();
    return STARTER_CATEGORIES.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, colPath);
  }
}

export async function updateCategory(
  categoryId: string,
  input: UpdateCategoryInput
): Promise<void> {
  const uid = requireUid();
  const path = categoryDocPath(uid, categoryId);
  const { db } = getFirebaseServices();

  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (input.name !== undefined) updates.name = input.name.trim();
  if (input.type !== undefined) updates.type = input.type;
  if (input.color !== undefined) updates.color = input.color;
  if (input.icon !== undefined) updates.icon = input.icon.trim();
  if (input.isDefault !== undefined) updates.isDefault = input.isDefault;

  try {
    await updateDoc(doc(db, path), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCategory(categoryId: string): Promise<void> {
  const uid = requireUid();
  const path = categoryDocPath(uid, categoryId);
  const { db } = getFirebaseServices();

  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
