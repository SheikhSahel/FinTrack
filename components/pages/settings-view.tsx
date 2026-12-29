'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, LogOut, Moon, Shield, Sun } from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Dialog,
  Input,
  LoadingSkeleton,
  Select,
} from '@/components/ui';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { useToast } from '@/hooks/use-toast';
import {
  CURRENCY_LABELS,
  DEFAULT_CURRENCY,
  SUPPORTED_CURRENCIES,
  updateProfileSchema,
} from '@/lib/validation';
import type { SupportedCurrency } from '@/types';

export function SettingsView() {
  const router = useRouter();
  const {
    user,
    profile,
    profileLoading,
    profileError,
    retryProfileSync,
    savePreferences,
    logOut,
  } = useAuth();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();

  const defaultDisplayName =
    profile?.displayName ??
    user?.displayName ??
    user?.email?.split('@')[0] ??
    '';
  const defaultCurrency: SupportedCurrency = profile?.currency || DEFAULT_CURRENCY;

  const [draftDisplayName, setDraftDisplayName] = React.useState<string | null>(
    null
  );
  const [draftCurrency, setDraftCurrency] =
    React.useState<SupportedCurrency | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [saveMessage, setSaveMessage] = React.useState<string | null>(null);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [signOutDialogOpen, setSignOutDialogOpen] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);

  const displayName = draftDisplayName ?? defaultDisplayName;
  const currency = draftCurrency ?? defaultCurrency;

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaveMessage(null);
    setSaveError(null);

    const parsed = updateProfileSchema.safeParse({
      displayName,
      currency,
      themePreference: theme,
    });

    if (!parsed.success) {
      setSaveError(parsed.error.issues[0]?.message ?? 'Invalid profile values.');
      return;
    }

    setSaving(true);
    try {
      await savePreferences(parsed.data);
      setDraftDisplayName(null);
      setDraftCurrency(null);
      setSaveMessage(
        user?.emailVerified
          ? 'Preferences saved to your account.'
          : 'Display name updated. Verify your email to sync preferences to Firestore.'
      );
      toast({
        variant: 'success',
        title: 'Preferences saved',
        description: user?.emailVerified
          ? 'Your profile and display currency are synced.'
          : 'Display name updated locally. Verify email to sync to Cloud Firestore.',
      });
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : 'Unable to save preferences.';
      setSaveError(msg);
      toast({
        variant: 'error',
        title: 'Could not save preferences',
        description: msg,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmSignOut = async () => {
    setSigningOut(true);
    try {
      await logOut();
      router.replace('/login');
    } finally {
      setSigningOut(false);
      setSignOutDialogOpen(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="space-y-1.5 border-b border-slate-200 pb-6 dark:border-slate-800">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
          Settings
        </h1>
        <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-400">
          Manage your account profile, base currency, appearance, and session.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <form onSubmit={handleSave}>
          <Card>
            <CardHeader>
              <CardTitle>Profile &amp; display currency</CardTitle>
              <CardDescription>
                Stored privately under your authenticated Firebase user record.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-5">
              {profileLoading ? (
                <div className="space-y-4">
                  <LoadingSkeleton className="h-10 w-full" />
                  <LoadingSkeleton className="h-10 w-full" />
                  <LoadingSkeleton className="h-10 w-full" />
                </div>
              ) : (
                <>
                  <Input
                    label="Display name"
                    value={displayName}
                    onChange={(event) => setDraftDisplayName(event.target.value)}
                    placeholder="Your name"
                    maxLength={80}
                  />

                  <Input
                    label="Email address"
                    type="email"
                    value={user?.email ?? ''}
                    disabled
                    helperText={
                      user?.emailVerified
                        ? 'Verified email address'
                        : 'Pending email verification'
                    }
                  />

                  <Select
                    label="Base currency"
                    value={currency}
                    onChange={(event) =>
                      setDraftCurrency(event.target.value as SupportedCurrency)
                    }
                    helperText="Used as the default display currency across accounts and budgets."
                  >
                    {SUPPORTED_CURRENCIES.map((code) => (
                      <option key={code} value={code}>
                        {CURRENCY_LABELS[code]}
                      </option>
                    ))}
                  </Select>
                </>
              )}

              {profileError ? (
                <div
                  role="alert"
                  className="flex flex-col gap-3 rounded-lg border border-amber-300/70 bg-amber-50/80 px-4 py-3 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200"
                >
                  <span>{profileError}</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void retryProfileSync()}
                  >
                    Retry
                  </Button>
                </div>
              ) : null}

              {saveError ? (
                <p
                  role="alert"
                  className="text-sm font-medium text-rose-600 dark:text-rose-400"
                >
                  {saveError}
                </p>
              ) : null}

              {saveMessage ? (
                <p
                  role="status"
                  className="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-400"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{saveMessage}</span>
                </p>
              ) : null}
            </CardContent>

            <CardFooter>
              <Button
                type="submit"
                variant="primary"
                isLoading={saving}
                loadingText="Saving..."
                disabled={profileLoading}
              >
                Save preferences
              </Button>
            </CardFooter>
          </Card>
        </form>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Appearance</CardTitle>
              <CardDescription>
                Choose your preferred workspace theme. Dark mode is the default.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-100 p-1 dark:bg-[#0B1220]">
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  aria-pressed={theme === 'dark'}
                  className={`flex h-10 items-center justify-center gap-2 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                    theme === 'dark'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  <Moon className="h-4 w-4" aria-hidden="true" />
                  <span>Dark</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  aria-pressed={theme === 'light'}
                  className={`flex h-10 items-center justify-center gap-2 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                    theme === 'light'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  <Sun className="h-4 w-4" aria-hidden="true" />
                  <span>Light</span>
                </button>
              </div>
              <p className="pt-1 text-xs text-slate-600 dark:text-slate-400">
                Press{' '}
                <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-800">
                  ⌘K
                </kbd>{' '}
                for quick actions or{' '}
                <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] dark:border-slate-700 dark:bg-slate-800">
                  ?
                </kbd>{' '}
                for keyboard shortcuts.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Account &amp; session</CardTitle>
              <CardDescription>
                All Cloud Firestore collections are scoped to your account ID.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-start gap-3">
                <Shield
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Authenticated user ID
                  </p>
                  <p className="truncate font-mono text-xs text-slate-900 dark:text-slate-200">
                    {user?.uid ?? 'Unavailable'}
                  </p>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => setSignOutDialogOpen(true)}
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>Sign out</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog
        open={signOutDialogOpen}
        onClose={() => setSignOutDialogOpen(false)}
        title="Sign out of Fintrack?"
        description="You will be redirected to the sign-in screen. Your saved data remains private in Cloud Firestore."
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setSignOutDialogOpen(false)}
              disabled={signingOut}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => void handleConfirmSignOut()}
              isLoading={signingOut}
              loadingText="Signing out..."
            >
              Sign out
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Signed in as{' '}
          <span className="font-medium text-slate-900 dark:text-slate-100">
            {user?.email ?? displayName}
          </span>
          .
        </p>
      </Dialog>
    </div>
  );
}
