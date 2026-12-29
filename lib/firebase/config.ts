import appletFirebaseConfig from '../../firebase-applet-config.json';

export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  databaseId?: string;
}

export interface FirebaseConfigResult {
  config: FirebaseClientConfig | null;
  missingKeys: string[];
  errorMessage: string | null;
  source: 'env' | 'applet-config' | 'none';
}

interface AppletConfigShape {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  firestoreDatabaseId?: string;
}

const REQUIRED_ENV_KEYS = [
  'NEXT_PUBLIC_FIREBASE_API_KEY',
  'NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN',
  'NEXT_PUBLIC_FIREBASE_PROJECT_ID',
  'NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET',
  'NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID',
  'NEXT_PUBLIC_FIREBASE_APP_ID',
] as const;

function cleanValue(value: string | undefined): string {
  if (!value) return '';
  const trimmed = value.trim();
  if (
    trimmed.startsWith('YOUR_') ||
    trimmed === 'MY_FIREBASE_API_KEY' ||
    trimmed === ''
  ) {
    return '';
  }
  return trimmed;
}

export interface FirebaseEmulatorConfig {
  useEmulator: boolean;
  authEmulatorUrl: string;
  firestoreEmulatorHost: string;
  firestoreEmulatorPort: number;
}

/**
 * Reads emulator settings using bare static process.env property accesses so
 * Next.js Webpack DefinePlugin always inlines NEXT_PUBLIC_* values in client bundles.
 */
export function resolveFirebaseEmulatorConfig(): FirebaseEmulatorConfig {
  const rawUseEmulator = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR;
  const rawAuthUrl = process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL;
  const rawFirestoreHost =
    process.env.NEXT_PUBLIC_FIREBASE_FIRESTORE_EMULATOR_HOST;
  const rawFirestorePort =
    process.env.NEXT_PUBLIC_FIREBASE_FIRESTORE_EMULATOR_PORT;

  const useEmulator = (rawUseEmulator ?? '').trim().toLowerCase() === 'true';
  const authEmulatorUrl = (rawAuthUrl ?? '').trim() || 'http://127.0.0.1:9099';
  const firestoreEmulatorHost =
    (rawFirestoreHost ?? '').trim() || '127.0.0.1';
  const parsedPort = Number((rawFirestorePort ?? '').trim() || '8080');
  const firestoreEmulatorPort =
    Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535
      ? parsedPort
      : 8080;

  return {
    useEmulator,
    authEmulatorUrl,
    firestoreEmulatorHost,
    firestoreEmulatorPort,
  };
}

/**
 * Reads Firebase configuration from NEXT_PUBLIC_FIREBASE_* environment variables first
 * (for Vercel and local .env.local deployments), falling back to the provisioned
 * firebase-applet-config.json file when environment variables are not set.
 */
export function resolveFirebaseConfig(): FirebaseConfigResult {
  // Next.js requires static property access on process.env for client bundle replacement.
  const envValues = {
    NEXT_PUBLIC_FIREBASE_API_KEY: cleanValue(
      process.env.NEXT_PUBLIC_FIREBASE_API_KEY
    ),
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: cleanValue(
      process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
    ),
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: cleanValue(
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
    ),
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: cleanValue(
      process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET
    ),
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: cleanValue(
      process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
    ),
    NEXT_PUBLIC_FIREBASE_APP_ID: cleanValue(
      process.env.NEXT_PUBLIC_FIREBASE_APP_ID
    ),
  };

  const envDatabaseId = cleanValue(process.env.NEXT_PUBLIC_FIREBASE_DATABASE_ID);
  const { useEmulator } = resolveFirebaseEmulatorConfig();
  const missingEnvKeys = REQUIRED_ENV_KEYS.filter((key) => !envValues[key]);

  if (missingEnvKeys.length === 0) {
    return {
      config: {
        apiKey: envValues.NEXT_PUBLIC_FIREBASE_API_KEY,
        authDomain: envValues.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
        projectId: envValues.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
        storageBucket: envValues.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
        messagingSenderId: envValues.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
        appId: envValues.NEXT_PUBLIC_FIREBASE_APP_ID,
        databaseId:
          envDatabaseId && envDatabaseId !== '(default)'
            ? envDatabaseId
            : undefined,
      },
      missingKeys: [],
      errorMessage: null,
      source: 'env',
    };
  }

  const fallback = appletFirebaseConfig as AppletConfigShape;
  const fallbackConfig = {
    apiKey: cleanValue(fallback.apiKey),
    authDomain: cleanValue(fallback.authDomain),
    projectId: cleanValue(fallback.projectId),
    storageBucket: cleanValue(fallback.storageBucket),
    messagingSenderId: cleanValue(fallback.messagingSenderId),
    appId: cleanValue(fallback.appId),
    databaseId: cleanValue(fallback.firestoreDatabaseId),
  };

  const hasCompleteFallback =
    fallbackConfig.apiKey &&
    fallbackConfig.authDomain &&
    fallbackConfig.projectId &&
    fallbackConfig.storageBucket &&
    fallbackConfig.messagingSenderId &&
    fallbackConfig.appId;

  if (hasCompleteFallback) {
    // When running against the local emulator, default to (default) unless the user
    // explicitly sets NEXT_PUBLIC_FIREBASE_DATABASE_ID so it matches firebase.json rules.
    const resolvedFallbackDatabaseId = useEmulator
      ? envDatabaseId
      : envDatabaseId || fallbackConfig.databaseId;

    return {
      config: {
        apiKey: fallbackConfig.apiKey,
        authDomain: fallbackConfig.authDomain,
        projectId: fallbackConfig.projectId,
        storageBucket: fallbackConfig.storageBucket,
        messagingSenderId: fallbackConfig.messagingSenderId,
        appId: fallbackConfig.appId,
        databaseId:
          resolvedFallbackDatabaseId &&
          resolvedFallbackDatabaseId !== '(default)'
            ? resolvedFallbackDatabaseId
            : undefined,
      },
      missingKeys: [],
      errorMessage: null,
      source: 'applet-config',
    };
  }

  return {
    config: null,
    missingKeys: [...missingEnvKeys],
    errorMessage: `Missing required Firebase environment variables: ${missingEnvKeys.join(', ')}. Copy .env.example to .env.local and provide your Firebase web app configuration.`,
    source: 'none',
  };
}
