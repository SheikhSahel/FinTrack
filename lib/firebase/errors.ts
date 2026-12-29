import { FirebaseError } from 'firebase/app';
import {
  getFirebaseServices,
  getFirebaseTargetInfo,
  type FirebaseTargetInfo,
} from './client';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
  firebaseTarget?: FirebaseTargetInfo;
}

/**
 * Throws a structured JSON error payload whenever a Firestore operation fails
 * so permission denials and configuration errors carry full diagnostic context.
 */
export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  let currentUser = null;
  try {
    currentUser = getFirebaseServices().auth.currentUser;
  } catch {
    currentUser = null;
  }

  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
    firebaseTarget: getFirebaseTargetInfo(),
  };

  const isOffline =
    errInfo.error.includes('the client is offline') ||
    errInfo.error.toLowerCase().includes('unavailable');

  if (isOffline) {
    console.warn('Firestore Error (offline): ', JSON.stringify(errInfo));
  } else {
    console.error('Firestore Error: ', JSON.stringify(errInfo));
  }
  throw new Error(JSON.stringify(errInfo));
}

export function getFirestoreOfflineMessage(): string {
  const target = getFirebaseTargetInfo();
  const projectLabel = target.projectId ?? 'your Firebase project';
  if (target.mode === 'emulator') {
    const host = target.firestoreEmulatorHost ?? '127.0.0.1';
    const port = target.firestoreEmulatorPort ?? 8080;
    return `Unable to reach the local Firestore Emulator at ${host}:${port} (${projectLabel}/${target.databaseId}). Start it with: npx firebase emulators:start --project ${projectLabel}`;
  }
  return `Unable to reach Cloud Firestore (${projectLabel}/${target.databaseId}). Confirm Cloud Firestore is created in the Firebase Console, check your network or ad-blocker settings, and retry.`;
}

export function getFriendlyAuthError(error: unknown): string {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case 'auth/invalid-email':
        return 'Enter a valid email address.';
      case 'auth/user-disabled':
        return 'This account has been disabled. Contact support for help.';
      case 'auth/user-not-found':
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
        return 'Incorrect email or password. Please check your credentials and try again.';
      case 'auth/email-already-in-use':
        return 'An account with this email already exists. Try signing in instead.';
      case 'auth/weak-password':
        return 'Choose a stronger password with at least 8 characters.';
      case 'auth/too-many-requests':
        return 'Too many attempts. Please wait a few minutes before trying again.';
      case 'auth/popup-closed-by-user':
        return 'Google sign-in was cancelled before completing.';
      case 'auth/popup-blocked':
        return 'Pop-up blocked by your browser. Allow pop-ups for this site and try again.';
      case 'auth/network-request-failed':
        return 'Network error. Check your internet connection and try again.';
      case 'auth/operation-not-allowed':
        return 'Email/password sign-in is not yet enabled in Firebase Console. Enable it under Authentication -> Sign-in method, or use Google sign-in.';
      case 'auth/invalid-refresh-token':
      case 'auth/user-token-expired':
        return 'Your session has expired or belongs to a previous Firebase environment. Please sign in again.';
      case 'auth/unauthorized-domain':
        return 'This domain is not authorized for Firebase Authentication. Add it under Authentication -> Settings -> Authorized domains.';
      default:
        return error.message || 'Authentication failed. Please try again.';
    }
  }

  if (error instanceof Error) {
    return error.message;
  }

  return 'An unexpected authentication error occurred.';
}
