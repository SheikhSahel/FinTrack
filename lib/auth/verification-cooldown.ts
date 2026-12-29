'use client';

export const VERIFICATION_RESEND_COOLDOWN_SECONDS = 60;

const STORAGE_PREFIX = 'fintrack-verify-cooldown:';
const memoryFallback = new Map<string, number>();

function getStorageKey(uid: string): string {
  return `${STORAGE_PREFIX}${uid}`;
}

function readCooldownExpiry(uid: string): number {
  const key = getStorageKey(uid);
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const raw = window.sessionStorage.getItem(key);
      if (raw) {
        const parsed = Number(raw);
        if (Number.isFinite(parsed)) return parsed;
      }
    }
  } catch {
    // Privacy settings or extensions may block sessionStorage; fall back to memory.
  }
  return memoryFallback.get(uid) ?? 0;
}

export function getVerificationCooldownRemaining(uid: string): number {
  if (!uid) return 0;
  const expiresAt = readCooldownExpiry(uid);
  const remainingMs = expiresAt - Date.now();
  if (remainingMs <= 0) return 0;
  return Math.ceil(remainingMs / 1000);
}

export function startVerificationCooldown(
  uid: string,
  durationSeconds = VERIFICATION_RESEND_COOLDOWN_SECONDS
): number {
  const expiresAt = Date.now() + durationSeconds * 1000;
  memoryFallback.set(uid, expiresAt);
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(getStorageKey(uid), String(expiresAt));
    }
  } catch {
    // Ignore storage write errors when browser blocks storage.
  }
  return expiresAt;
}

export function clearVerificationCooldown(uid: string): void {
  memoryFallback.delete(uid);
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(getStorageKey(uid));
    }
  } catch {
    // Ignore storage cleanup errors.
  }
}
