'use client';

import * as React from 'react';
import { MailCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import {
  clearVerificationCooldown,
  getVerificationCooldownRemaining,
  startVerificationCooldown,
} from '@/lib/auth/verification-cooldown';

export function EmailVerificationBanner() {
  const {
    user,
    emailVerified,
    resendVerificationEmail,
    refreshVerificationStatus,
  } = useAuth();
  const uid = user?.uid ?? '';
  const [sending, setSending] = React.useState(false);
  const [checking, setChecking] = React.useState(false);
  const [cooldownSeconds, setCooldownSeconds] = React.useState(0);
  const [feedback, setFeedback] = React.useState<{
    tone: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);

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

  if (!user || emailVerified) {
    return null;
  }

  const handleResend = async () => {
    if (!uid || cooldownSeconds > 0) return;
    setSending(true);
    setFeedback(null);
    try {
      await resendVerificationEmail();
      startVerificationCooldown(uid);
      setCooldownSeconds(getVerificationCooldownRemaining(uid));
      setFeedback({
        tone: 'success',
        message: 'Verification email sent. Check your inbox and spam folder.',
      });
    } catch (error) {
      setFeedback({
        tone: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'Unable to send verification email.',
      });
    } finally {
      setSending(false);
    }
  };

  const handleCheck = async () => {
    setChecking(true);
    setFeedback(null);
    try {
      const verified = await refreshVerificationStatus();
      if (verified) {
        if (uid) clearVerificationCooldown(uid);
      } else {
        setFeedback({
          tone: 'info',
          message:
            'Email is not verified yet. Open the link from your inbox first.',
        });
      }
    } catch (error) {
      setFeedback({
        tone: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'Unable to check verification status.',
      });
    } finally {
      setChecking(false);
    }
  };

  const feedbackClass =
    feedback?.tone === 'success'
      ? 'text-emerald-700 dark:text-emerald-300'
      : feedback?.tone === 'error'
        ? 'text-rose-700 dark:text-rose-300'
        : 'text-amber-800 dark:text-amber-300';

  return (
    <div
      role="status"
      className="border-b border-amber-300/60 bg-amber-50/90 px-4 py-3 text-sm text-amber-950 md:px-6 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200"
    >
      <div className="mx-auto flex max-w-[1200px] flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5 sm:items-center">
          <MailCheck
            className="mt-0.5 h-4 w-4 shrink-0 sm:mt-0"
            aria-hidden="true"
          />
          <div className="space-y-0.5">
            <p className="font-medium">
              Verify your email address to enable cloud writes.
            </p>
            {feedback ? (
              <p className={`text-xs ${feedbackClass}`}>{feedback.message}</p>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleResend()}
            isLoading={sending}
            loadingText="Sending..."
            disabled={checking || cooldownSeconds > 0}
          >
            {cooldownSeconds > 0 ? `Resend (${cooldownSeconds}s)` : 'Resend email'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleCheck()}
            isLoading={checking}
            loadingText="Checking..."
            disabled={sending}
          >
            Refresh status
          </Button>
        </div>
      </div>
    </div>
  );
}
