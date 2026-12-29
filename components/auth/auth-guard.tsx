'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { ErrorState, LoadingSpinner } from '@/components/ui/states';

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, emailVerified, authReady, configError } = useAuth();

  React.useEffect(() => {
    if (!authReady || configError) return;
    if (!user) {
      router.replace('/login');
      return;
    }
    if (!emailVerified) {
      router.replace('/verify-email');
    }
  }, [authReady, configError, user, emailVerified, router]);

  if (configError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-12 dark:bg-[#080D18]">
        <div className="w-full max-w-lg">
          <ErrorState
            title="Firebase configuration required"
            message={configError}
          />
        </div>
      </div>
    );
  }

  if (!authReady || !user || !emailVerified) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-[#080D18]">
        <LoadingSpinner
          label={
            !authReady
              ? 'Checking your session...'
              : !user
                ? 'Redirecting to sign in...'
                : 'Redirecting to email verification...'
          }
        />
      </div>
    );
  }

  return <>{children}</>;
}
