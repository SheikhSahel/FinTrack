'use client';

import * as React from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile as updateAuthProfile,
  sendEmailVerification,
  reload,
  type User,
} from 'firebase/auth';
import {
  getFirebaseConfigStatus,
  getFirebaseServices,
} from '@/lib/firebase/client';
import {
  getFirestoreOfflineMessage,
  getFriendlyAuthError,
} from '@/lib/firebase/errors';
import {
  createUserProfile,
  getUserProfile,
  updateUserProfile,
} from '@/lib/services/firestore';
import { DEFAULT_CURRENCY } from '@/lib/validation';
import type {
  SupportedCurrency,
  ThemePreference,
  UpdateUserProfileInput,
  UserProfile,
} from '@/types';

interface AuthContextValue {
  user: User | null;
  emailVerified: boolean;
  profile: UserProfile | null;
  authReady: boolean;
  profileLoading: boolean;
  profileError: string | null;
  configError: string | null;
  retryProfileSync: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (
    displayName: string,
    email: string,
    password: string
  ) => Promise<{
    uid: string;
    verificationEmailSent: boolean;
    verificationEmailError?: string;
  }>;
  signInWithGoogle: () => Promise<void>;
  logOut: () => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  savePreferences: (input: {
    displayName?: string;
    currency?: SupportedCurrency;
    themePreference?: ThemePreference;
  }) => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | undefined>(
  undefined
);

function parseProfileSyncError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    const lower = parsed.error?.toLowerCase() ?? '';
    if (
      lower.includes('the client is offline') ||
      lower.includes('unavailable')
    ) {
      return getFirestoreOfflineMessage();
    }
    if (parsed.error) {
      return parsed.error;
    }
  } catch {
    const lower = raw.toLowerCase();
    if (
      lower.includes('the client is offline') ||
      lower.includes('unavailable')
    ) {
      return getFirestoreOfflineMessage();
    }
  }
  return 'Unable to load your profile from Cloud Firestore.';
}

const STALE_SESSION_ERROR_CODES = new Set([
  'auth/invalid-refresh-token',
  'auth/user-token-expired',
  'auth/user-not-found',
  'auth/user-disabled',
]);

function isStaleSessionError(error: unknown): boolean {
  if (
    error &&
    typeof error === 'object' &&
    'code' in error &&
    typeof (error as { code: unknown }).code === 'string' &&
    STALE_SESSION_ERROR_CODES.has((error as { code: string }).code)
  ) {
    return true;
  }
  const message = error instanceof Error ? error.message : String(error);
  return (
    message.includes('auth/invalid-refresh-token') ||
    message.includes('auth/user-token-expired') ||
    message.includes('auth/user-not-found')
  );
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const initialConfigStatus = React.useMemo(
    () => getFirebaseConfigStatus(),
    []
  );
  const [user, setUser] = React.useState<User | null>(null);
  const [emailVerified, setEmailVerified] = React.useState(false);
  const [profile, setProfile] = React.useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = React.useState(
    () => !initialConfigStatus.config
  );
  const [profileLoading, setProfileLoading] = React.useState(false);
  const [profileError, setProfileError] = React.useState<string | null>(null);
  const [runtimeConfigError, setRuntimeConfigError] = React.useState<
    string | null
  >(null);

  const configError = initialConfigStatus.errorMessage ?? runtimeConfigError;

  const syncUserProfile = React.useCallback(async (firebaseUser: User) => {
    // Firestore security rules require email_verified == true for profile writes;
    // avoid querying a non-existent profile doc before the user verifies their email.
    if (!firebaseUser.emailVerified) {
      setProfile(null);
      setProfileError(null);
      setProfileLoading(false);
      return;
    }

    setProfileLoading(true);
    setProfileError(null);
    try {
      const existingProfile = await getUserProfile(firebaseUser.uid);
      if (existingProfile) {
        setProfile(
          existingProfile.currency
            ? existingProfile
            : { ...existingProfile, currency: DEFAULT_CURRENCY }
        );
        return;
      }

      if (firebaseUser.email) {
        const created = await createUserProfile({
          displayName:
            firebaseUser.displayName ??
            firebaseUser.email.split('@')[0] ??
            'Fintrack User',
          email: firebaseUser.email,
          photoURL: firebaseUser.photoURL ?? undefined,
          currency: DEFAULT_CURRENCY,
          themePreference: 'dark',
        });
        setProfile(created);
      } else {
        setProfile(null);
      }
    } catch (error) {
      if (isStaleSessionError(error)) {
        try {
          await signOut(getFirebaseServices().auth);
        } catch {
          // Ignore sign-out cleanup failures for an already invalid session.
        }
        setUser(null);
        setProfile(null);
        setProfileError(null);
        return;
      }
      const message = parseProfileSyncError(error);
      console.warn('Profile sync deferred:', message);
      setProfileError(message);
      setProfile(null);
    } finally {
      setProfileLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (!initialConfigStatus.config) {
      return;
    }

    let active = true;
    let unsubscribe: (() => void) | undefined;
    try {
      const { auth } = getFirebaseServices();
      unsubscribe = onAuthStateChanged(
        auth,
        (firebaseUser) => {
          if (!active) return;
          if (!firebaseUser) {
            setUser(null);
            setEmailVerified(false);
            setProfile(null);
            setProfileLoading(false);
            setAuthReady(true);
            return;
          }

          void firebaseUser
            .getIdToken()
            .then(() => {
              if (!active) return;
              setUser(firebaseUser);
              setEmailVerified(Boolean(firebaseUser.emailVerified));
              setAuthReady(true);
              void syncUserProfile(firebaseUser);
            })
            .catch((tokenError: unknown) => {
              if (!active) return;
              if (isStaleSessionError(tokenError)) {
                // Clear stale persisted sessions (e.g. after switching Firebase projects
                // or restarting the Auth Emulator without persisted data).
                void signOut(auth).catch(() => {});
                setUser(null);
                setEmailVerified(false);
                setProfile(null);
                setProfileLoading(false);
                setAuthReady(true);
                return;
              }
              setUser(firebaseUser);
              setEmailVerified(Boolean(firebaseUser.emailVerified));
              setAuthReady(true);
              void syncUserProfile(firebaseUser);
            });
        },
        (error) => {
          if (!active) return;
          console.error('Auth state listener error:', error);
          setAuthReady(true);
        }
      );
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Failed to initialize Firebase Authentication.';
      queueMicrotask(() => {
        setRuntimeConfigError(message);
        setAuthReady(true);
      });
    }

    return () => {
      active = false;
      if (unsubscribe) unsubscribe();
    };
  }, [initialConfigStatus.config, syncUserProfile]);

  const signInWithEmail = React.useCallback(
    async (email: string, password: string): Promise<void> => {
      try {
        const { auth } = getFirebaseServices();
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } catch (error) {
        throw new Error(getFriendlyAuthError(error));
      }
    },
    []
  );

  const registerWithEmail = React.useCallback(
    async (
      displayName: string,
      email: string,
      password: string
    ): Promise<{
      uid: string;
      verificationEmailSent: boolean;
      verificationEmailError?: string;
    }> => {
      try {
        const { auth } = getFirebaseServices();
        const credential = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );
        await updateAuthProfile(credential.user, {
          displayName: displayName.trim(),
        });

        let verificationEmailSent = false;
        let verificationEmailError: string | undefined;
        try {
          await sendEmailVerification(credential.user);
          verificationEmailSent = true;
        } catch (verifyError) {
          verificationEmailError = getFriendlyAuthError(verifyError);
          console.error('Failed to send verification email:', verifyError);
        }

        setUser(credential.user);
        setEmailVerified(Boolean(credential.user.emailVerified));
        return {
          uid: credential.user.uid,
          verificationEmailSent,
          verificationEmailError,
        };
      } catch (error) {
        throw new Error(getFriendlyAuthError(error));
      }
    },
    []
  );

  const signInWithGoogle = React.useCallback(async (): Promise<void> => {
    try {
      const { auth, googleProvider } = getFirebaseServices();
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      throw new Error(getFriendlyAuthError(error));
    }
  }, []);

  const logOut = React.useCallback(async (): Promise<void> => {
    try {
      const { auth } = getFirebaseServices();
      await signOut(auth);
      setEmailVerified(false);
      setProfile(null);
    } catch (error) {
      throw new Error(getFriendlyAuthError(error));
    }
  }, []);

  const resendVerificationEmail = React.useCallback(async (): Promise<void> => {
    const { auth } = getFirebaseServices();
    if (!auth.currentUser) {
      throw new Error('You must be signed in to send a verification email.');
    }
    try {
      await sendEmailVerification(auth.currentUser);
    } catch (error) {
      throw new Error(getFriendlyAuthError(error));
    }
  }, []);

  const refreshVerificationStatus =
    React.useCallback(async (): Promise<boolean> => {
      const { auth } = getFirebaseServices();
      if (!auth.currentUser) return false;
      await reload(auth.currentUser);
      const updatedUser = auth.currentUser;
      const isVerified = Boolean(updatedUser.emailVerified);
      if (isVerified) {
        // Force-refresh ID token so Firestore Security Rules immediately see email_verified: true.
        await updatedUser.getIdToken(true);
      }
      setUser(updatedUser);
      setEmailVerified(isVerified);
      if (isVerified) {
        await syncUserProfile(updatedUser);
      }
      return isVerified;
    }, [syncUserProfile]);

  const savePreferences = React.useCallback(
    async (input: UpdateUserProfileInput): Promise<void> => {
      const { auth } = getFirebaseServices();
      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new Error('You must be signed in to update your settings.');
      }

      if (input.displayName !== undefined) {
        await updateAuthProfile(currentUser, {
          displayName: input.displayName.trim(),
        });
        setUser(currentUser);
      }

      if (!currentUser.emailVerified) {
        return;
      }

      if (profile) {
        await updateUserProfile(input);
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                displayName: input.displayName?.trim() ?? prev.displayName,
                currency: input.currency ?? prev.currency,
                themePreference: input.themePreference ?? prev.themePreference,
              }
            : prev
        );
      } else if (currentUser.email) {
        const created = await createUserProfile({
          displayName:
            input.displayName ??
            currentUser.displayName ??
            currentUser.email.split('@')[0] ??
            'Fintrack User',
          email: currentUser.email,
          photoURL: currentUser.photoURL ?? undefined,
          currency: input.currency ?? DEFAULT_CURRENCY,
          themePreference: input.themePreference ?? 'dark',
        });
        setProfile(created);
      }
    },
    [profile]
  );

  const retryProfileSync = React.useCallback(async (): Promise<void> => {
    const { auth } = getFirebaseServices();
    if (!auth.currentUser) return;
    await syncUserProfile(auth.currentUser);
  }, [syncUserProfile]);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      emailVerified,
      profile,
      authReady,
      profileLoading,
      profileError,
      configError,
      retryProfileSync,
      signInWithEmail,
      registerWithEmail,
      signInWithGoogle,
      logOut,
      resendVerificationEmail,
      refreshVerificationStatus,
      savePreferences,
    }),
    [
      user,
      emailVerified,
      profile,
      authReady,
      profileLoading,
      profileError,
      configError,
      retryProfileSync,
      signInWithEmail,
      registerWithEmail,
      signInWithGoogle,
      logOut,
      resendVerificationEmail,
      refreshVerificationStatus,
      savePreferences,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuthContext(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return ctx;
}
