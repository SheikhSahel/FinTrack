'use client';

import { initializeApp, getApps, getApp, FirebaseError, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  connectAuthEmulator,
  GoogleAuthProvider,
  browserLocalPersistence,
  browserSessionPersistence,
  inMemoryPersistence,
  setPersistence,
  type Auth,
} from 'firebase/auth';
import {
  getFirestore,
  connectFirestoreEmulator,
  initializeFirestore,
  doc,
  getDocFromServer,
  type Firestore,
} from 'firebase/firestore';
import {
  resolveFirebaseConfig,
  resolveFirebaseEmulatorConfig,
  type FirebaseConfigResult,
} from './config';

export interface FirebaseClientServices {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  googleProvider: GoogleAuthProvider;
}

interface EmulatorConnectionState {
  authConnected: boolean;
  firestoreConnected: boolean;
}

const globalForFirebase = globalThis as typeof globalThis & {
  __fintrackFirebaseEmulatorState?: EmulatorConnectionState;
};

function getEmulatorConnectionState(): EmulatorConnectionState {
  if (!globalForFirebase.__fintrackFirebaseEmulatorState) {
    globalForFirebase.__fintrackFirebaseEmulatorState = {
      authConnected: false,
      firestoreConnected: false,
    };
  }
  return globalForFirebase.__fintrackFirebaseEmulatorState;
}

let cachedServices: FirebaseClientServices | null = null;
let connectionChecked = false;

export interface FirebaseTargetInfo {
  projectId: string | null;
  databaseId: string;
  mode: 'emulator' | 'live';
  authEmulatorConnected: boolean;
  firestoreEmulatorConnected: boolean;
  authEmulatorUrl: string | null;
  firestoreEmulatorHost: string | null;
  firestoreEmulatorPort: number | null;
}

export function getFirebaseTargetInfo(): FirebaseTargetInfo {
  const resolved = resolveFirebaseConfig();
  const emu = resolveFirebaseEmulatorConfig();
  const state = getEmulatorConnectionState();

  return {
    projectId: resolved.config?.projectId ?? null,
    databaseId: resolved.config?.databaseId ?? '(default)',
    mode: emu.useEmulator ? 'emulator' : 'live',
    authEmulatorConnected: state.authConnected,
    firestoreEmulatorConnected: state.firestoreConnected,
    authEmulatorUrl: emu.useEmulator ? emu.authEmulatorUrl : null,
    firestoreEmulatorHost: emu.useEmulator ? emu.firestoreEmulatorHost : null,
    firestoreEmulatorPort: emu.useEmulator ? emu.firestoreEmulatorPort : null,
  };
}

export function getFirebaseConfigStatus(): FirebaseConfigResult {
  return resolveFirebaseConfig();
}

function connectEmulatorsIfEnabled(auth: Auth, db: Firestore): void {
  if (typeof window === 'undefined') {
    return;
  }

  const {
    useEmulator,
    authEmulatorUrl,
    firestoreEmulatorHost,
    firestoreEmulatorPort,
  } = resolveFirebaseEmulatorConfig();
  if (!useEmulator) {
    return;
  }

  const state = getEmulatorConnectionState();

  if (!state.authConnected) {
    if (!auth.emulatorConfig) {
      connectAuthEmulator(auth, authEmulatorUrl, { disableWarnings: true });
    }
    state.authConnected = true;
  }

  if (!state.firestoreConnected) {
    try {
      connectFirestoreEmulator(db, firestoreEmulatorHost, firestoreEmulatorPort);
    } catch (error) {
      // During Next.js Fast Refresh, Firestore may already be connected to the emulator.
      const message = error instanceof Error ? error.message : String(error);
      if (!message.toLowerCase().includes('already been started')) {
        throw error;
      }
    }
    state.firestoreConnected = true;
  }
}

function initFirestoreClient(app: FirebaseApp, databaseId?: string): Firestore {
  if (typeof window === 'undefined') {
    return databaseId ? getFirestore(app, databaseId) : getFirestore(app);
  }

  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        ignoreUndefinedProperties: true,
      },
      databaseId
    );
  } catch {
    // Firestore was already initialized for this app/databaseId (e.g., Fast Refresh).
    return databaseId ? getFirestore(app, databaseId) : getFirestore(app);
  }
}

/**
 * Initializes and returns singleton Firebase services (App, Auth, Firestore).
 * Throws a clear configuration error if required variables are missing.
 */
export function getFirebaseServices(): FirebaseClientServices {
  if (cachedServices) {
    return cachedServices;
  }

  const resolved = resolveFirebaseConfig();
  if (!resolved.config) {
    throw new Error(
      resolved.errorMessage ?? 'Firebase configuration is incomplete.'
    );
  }

  const { databaseId, ...firebaseOptions } = resolved.config;

  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseOptions);
  const auth = getAuth(app);
  const db = initFirestoreClient(app, databaseId);

  // Connect emulators BEFORE persistence setup, auth listeners, or any Firestore requests.
  connectEmulatorsIfEnabled(auth, db);

  const googleProvider = new GoogleAuthProvider();
  googleProvider.setCustomParameters({ prompt: 'select_account' });

  if (typeof window !== 'undefined') {
    void configureAuthPersistence(auth);
  }

  cachedServices = { app, auth, db, googleProvider };

  if (typeof window !== 'undefined' && !connectionChecked) {
    connectionChecked = true;
    void testFirestoreConnection(db, firebaseOptions.projectId, databaseId);
  }

  return cachedServices;
}

async function configureAuthPersistence(auth: Auth): Promise<void> {
  const candidates = [
    browserLocalPersistence,
    browserSessionPersistence,
    inMemoryPersistence,
  ];
  for (const persistence of candidates) {
    try {
      await setPersistence(auth, persistence);
      return;
    } catch {
      // Try next storage backend when browser privacy settings or extensions block storage.
    }
  }
}

async function testFirestoreConnection(
  db: Firestore,
  projectId: string,
  databaseId?: string
): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return;
  }

  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    // A permission-denied response confirms Firestore is reachable and enforcing rules.
    if (error instanceof FirebaseError && error.code === 'permission-denied') {
      return;
    }

    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      const code = error instanceof FirebaseError ? error.code : 'unknown';
      console.warn(
        `Firestore connectivity check did not reach ${projectId}/${databaseId ?? '(default)'} (${code}): ${error.message}`
      );
    }
  }
}
