'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  LogOut,
  Mail,
  RefreshCw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LoadingSpinner } from '@/components/ui/states';
import { useAuth } from '@/hooks/use-auth';
import {
  clearVerificationCooldown,
  getVerificationCooldownRemaining,
  startVerificationCooldown,
} from '@/lib/auth/verification-cooldown';
import { AuthShell } from './auth-shell';

interface FeedbackState {
  tone: 'success' | 'error' | 'info';
  message: string;
}

export function VerifyEmailCard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    user,
    emailVerified,
    authReady,
    configError,
    resendVerificationEmail,
    refreshVerificationStatus,
    logOut,
  } = useAuth();

  const uid = user?.uid ?? '';
  const initialDelivery = searchParams.get('delivery');

  const [sending, setSending] = React.useState(false);
  const [checking, setChecking] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);
  const [actionFeedback, setActionFeedback] =
    React.useState<FeedbackState | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = React.useState(0);

  // Sync cooldown countdown from storage once user UID is known and tick every second.
  React.useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    const syncRemaining = () => {
      if (!cancelled) {
        setCooldownSeconds(getVerificationCooldownRemaining(uid));
      }
    };
    const immediateId = window.setTimeout(syncRemaining, 0);
    const intervalId = window.setInterval(syncRemaining, 1000);
    return () => {
      cancelled = true;
      window.clearTimeout(immediateId);
      window.clearInterval(intervalId);
    };
  }, [uid]);

  React.useEffect(() => {
    if (!authReady || configError) return;
    if (!user) {
      router.replace('/login');
      return;
    }
    if (emailVerified) {
      clearVerificationCooldown(user.uid);
      router.replace('/dashboard');
    }
  }, [authReady, configError, user, emailVerified, router]);

  const feedback: FeedbackState | null = React.useMemo(() => {
    if (actionFeedback) return actionFeedback;
    if (initialDelivery === 'sent') {
      return {
        tone: 'success',
        message:
          'Verification email sent. Open the link from your inbox or spam folder, then click "I\'ve verified my email".',
      };
    }
    if (initialDelivery === 'failed') {
      return {
        tone: 'error',
        message:
          'Your account was created, but we could not send the verification email yet. Click "Resend verification email" to try again.',
      };
    }
    return null;
  }, [actionFeedback, initialDelivery]);

  const handleResend = async () => {
    if (!uid || cooldownSeconds > 0) return;
    setSending(true);
    setActionFeedback(null);
    try {
      await resendVerificationEmail();
      startVerificationCooldown(uid);
      setCooldownSeconds(getVerificationCooldownRemaining(uid));
      setActionFeedback({
        tone: 'success',
        message:
          'A new verification email has been sent. Please check your inbox and spam folder.',
      });
    } catch (error) {
      setActionFeedback({
        tone: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'Unable to send verification email. Please try again.',
      });
    } finally {
      setSending(false);
    }
  };

  const handleCheckStatus = async () => {
    setChecking(true);
    setActionFeedback(null);
    try {
      const verified = await refreshVerificationStatus();
      if (verified) {
        if (uid) clearVerificationCooldown(uid);
        setActionFeedback({
          tone: 'success',
          message: 'Email verified! Opening your dashboard...',
        });
        router.replace('/dashboard');
      } else {
        setActionFeedback({
          tone: 'info',
          message:
            'Your email is not verified yet. Click the verification link sent to your address, then refresh again.',
        });
      }
    } catch (error) {
      setActionFeedback({
        tone: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'Unable to check verification status right now.',
      });
    } finally {
      setChecking(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logOut();
      router.replace('/login');
    } finally {
      setSigningOut(false);
    }
  };

  if (configError) {
    return (
      <AuthShell
        title="Verify your email"
        subtitle="Firebase configuration is required to continue."
        footer={null}
      >
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/35 dark:text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{configError}</span>
        </div>
      </AuthShell>
    );
  }

  if (!authReady || !user || emailVerified) {
    return (
      <AuthShell
        title="Verify your email"
        subtitle="Checking your authentication status..."
        footer={null}
      >
        <div className="py-6">
          <LoadingSpinner
            label={
              emailVerified
                ? 'Email verified! Redirecting...'
                : 'Checking your session...'
            }
          />
        </div>
      </AuthShell>
    );
  }

  const feedbackClasses =
    feedback?.tone === 'success'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/70 dark:bg-emerald-950/35 dark:text-emerald-200'
      : feedback?.tone === 'error'
        ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/35 dark:text-rose-200'
        : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/35 dark:text-amber-200';

  return (
    <AuthShell
      title="Check your inbox"
      subtitle="Verify your email address to unlock your Fintrack workspace and cloud storage."
      footer={
        <button
          type="button"
          onClick={() => void handleSignOut()}
          disabled={signingOut}
          className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-slate-900 disabled:opacity-60 dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          {signingOut ? 'Signing out...' : 'Sign out and use another email'}
        </button>
      }
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900/60">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
            <Mail className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Verification link sent to
            </p>
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
              {user.email ?? 'your email address'}
            </p>
          </div>
        </div>

        {feedback ? (
          <div
            role={feedback.tone === 'error' ? 'alert' : 'status'}
            className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm ${feedbackClasses}`}
          >
            {feedback.tone === 'success' ? (
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
            ) : (
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
            )}
            <span>{feedback.message}</span>
          </div>
        ) : null}

        <ol className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
          <li className="flex items-start gap-2">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              1
            </span>
            <span>Open the verification email sent to your address (check spam or junk folders too).</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              2
            </span>
            <span>Click the confirmation link inside the message to verify your account.</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              3
            </span>
            <span>Return here and click the button below to refresh your session.</span>
          </li>
        </ol>

        <div className="space-y-3 pt-1">
          <Button
            type="button"
            variant="primary"
            size="lg"
            className="w-full"
            onClick={() => void handleCheckStatus()}
            isLoading={checking}
            loadingText="Checking verification..."
            disabled={sending || signingOut}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            I&apos;ve verified my email
          </Button>

          <Button
            type="button"
            variant="outline"
            size="lg"
            className="w-full"
            onClick={() => void handleResend()}
            isLoading={sending}
            loadingText="Sending email..."
            disabled={checking || signingOut || cooldownSeconds > 0}
          >
            <Mail className="h-4 w-4" aria-hidden="true" />
            {cooldownSeconds > 0
              ? `Resend verification email (${cooldownSeconds}s)`
              : 'Resend verification email'}
          </Button>
        </div>
      </div>
    </AuthShell>
  );
}
