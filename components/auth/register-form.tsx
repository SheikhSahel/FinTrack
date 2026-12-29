'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/use-auth';
import { startVerificationCooldown } from '@/lib/auth/verification-cooldown';
import { registerSchema } from '@/lib/validation';
import { AuthShell } from './auth-shell';

interface FieldErrors {
  displayName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

export function RegisterForm() {
  const router = useRouter();
  const {
    user,
    emailVerified,
    authReady,
    configError,
    registerWithEmail,
    signInWithGoogle,
  } = useAuth();

  const [displayName, setDisplayName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [googleLoading, setGoogleLoading] = React.useState(false);

  React.useEffect(() => {
    if (!authReady || !user || submitting || googleLoading) return;
    router.replace(emailVerified ? '/dashboard' : '/verify-email');
  }, [authReady, user, emailVerified, submitting, googleLoading, router]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const parsed = registerSchema.safeParse({
      displayName,
      email,
      password,
      confirmPassword,
    });

    if (!parsed.success) {
      const nextErrors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof FieldErrors;
        if (key && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const result = await registerWithEmail(
        parsed.data.displayName,
        parsed.data.email,
        parsed.data.password
      );
      if (result.verificationEmailSent) {
        startVerificationCooldown(result.uid);
        router.replace('/verify-email?delivery=sent');
      } else {
        router.replace('/verify-email?delivery=failed');
      }
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'Unable to create account.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setFormError(null);
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'Unable to continue with Google.'
      );
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Start with a private workspace backed by Firebase Authentication and Cloud Firestore."
      footer={
        <>
          Already have an account?{' '}
          <Link
            href="/login"
            className="font-medium text-emerald-600 hover:text-emerald-500 dark:text-emerald-400 dark:hover:text-emerald-300"
          >
            Sign in
          </Link>
        </>
      }
    >
      <div className="space-y-5">
        {configError || formError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/35 dark:text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{configError ?? formError}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <Input
            label="Full name"
            type="text"
            name="displayName"
            autoComplete="name"
            placeholder="Alex Rivera"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            error={fieldErrors.displayName}
            disabled={submitting || googleLoading || Boolean(configError)}
          />

          <Input
            label="Email address"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={fieldErrors.email}
            disabled={submitting || googleLoading || Boolean(configError)}
          />

          <Input
            label="Password"
            type="password"
            name="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={fieldErrors.password}
            disabled={submitting || googleLoading || Boolean(configError)}
          />

          <Input
            label="Confirm password"
            type="password"
            name="confirmPassword"
            autoComplete="new-password"
            placeholder="Re-enter your password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            error={fieldErrors.confirmPassword}
            disabled={submitting || googleLoading || Boolean(configError)}
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="w-full"
            isLoading={submitting}
            loadingText="Creating account..."
            disabled={googleLoading || Boolean(configError)}
          >
            Create account
          </Button>
        </form>

        <div className="relative flex items-center py-1">
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          <span className="px-3 text-xs text-slate-500 dark:text-slate-500">
            or
          </span>
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
        </div>

        <Button
          type="button"
          variant="outline"
          size="lg"
          className="w-full"
          onClick={() => void handleGoogleSignIn()}
          isLoading={googleLoading}
          loadingText="Connecting Google..."
          disabled={submitting || Boolean(configError)}
        >
          Continue with Google
        </Button>
      </div>
    </AuthShell>
  );
}
