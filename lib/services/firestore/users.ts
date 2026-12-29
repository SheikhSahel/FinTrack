'use client';

import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { getFirebaseServices } from '@/lib/firebase/client';
import { handleFirestoreError, OperationType } from '@/lib/firebase/errors';
import {
  assertSafeHttpUrl,
  DEFAULT_CURRENCY,
  SCHEMA_LIMITS,
  updateProfileSchema,
} from '@/lib/validation';
import type {
  CreateUserProfileInput,
  UpdateUserProfileInput,
  UserProfile,
} from '@/types';
import { assertValidUid, userDocPath } from './paths';

function requireCurrentUid(): string {
  const uid = getFirebaseServices().auth.currentUser?.uid;
  if (!uid) {
    throw new Error('User must be authenticated to access profile records.');
  }
  return assertValidUid(uid);
}

export async function getUserProfile(
  uidOverride?: string
): Promise<UserProfile | null> {
  const activeUid = requireCurrentUid();
  if (uidOverride && uidOverride !== activeUid) {
    throw new Error('Cannot read another user profile.');
  }

  const path = userDocPath(activeUid);
  const { db } = getFirebaseServices();

  try {
    const snapshot = await getDoc(doc(db, path));
    if (!snapshot.exists()) return null;
    return snapshot.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createUserProfile(
  input: CreateUserProfileInput
): Promise<UserProfile> {
  const { db, auth } = getFirebaseServices();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('User must be authenticated to create a profile.');
  }

  const uid = assertValidUid(user.uid);
  const path = userDocPath(uid);
  const safePhotoUrl = assertSafeHttpUrl(input.photoURL);
  const trimmedName = input.displayName
    .trim()
    .slice(0, SCHEMA_LIMITS.displayName.max);
  const resolvedName =
    trimmedName.length > 0 ? trimmedName : (input.email.split('@')[0] ?? 'User');

  const payload: Record<string, unknown> = {
    uid,
    email: user.email ?? input.email,
    displayName: resolvedName,
    currency: input.currency ?? DEFAULT_CURRENCY,
    themePreference: input.themePreference ?? 'dark',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (safePhotoUrl) {
    payload.photoURL = safePhotoUrl;
  }

  try {
    await setDoc(doc(db, path), payload);
    const created = await getDoc(doc(db, path));
    return created.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserProfile(
  input: UpdateUserProfileInput
): Promise<void> {
  const { db, auth } = getFirebaseServices();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('User must be authenticated to access profile records.');
  }
  const uid = assertValidUid(user.uid);
  const path = userDocPath(uid);

  const updates: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (input.displayName !== undefined) {
    const validated = updateProfileSchema.shape.displayName.parse(
      input.displayName
    );
    updates.displayName = validated;
  }

  if (input.currency !== undefined) {
    updates.currency = updateProfileSchema.shape.currency.parse(input.currency);
  }

  if (input.themePreference !== undefined) {
    updates.themePreference = updateProfileSchema.shape.themePreference.parse(
      input.themePreference
    );
  }

  if (input.photoURL !== undefined) {
    const safeUrl = assertSafeHttpUrl(input.photoURL);
    if (safeUrl) {
      updates.photoURL = safeUrl;
    }
  }

  try {
    if (user.emailVerified) {
      const tokenResult = await user.getIdTokenResult();
      if (tokenResult.claims.email_verified !== true) {
        await user.getIdToken(true);
      }
    }
    await updateDoc(doc(db, path), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
