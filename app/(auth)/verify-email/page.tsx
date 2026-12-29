import * as React from 'react';
import type { Metadata } from 'next';
import { AuthShell } from '@/components/auth/auth-shell';
import { VerifyEmailCard } from '@/components/auth/verify-email-card';
import { LoadingSpinner } from '@/components/ui/states';

export const metadata: Metadata = {
  title: 'Verify Email · Fintrack',
};

export default function VerifyEmailPage() {
  return (
    <React.Suspense
      fallback={
        <AuthShell
          title="Verify your email"
          subtitle="Checking your authentication status..."
          footer={null}
        >
          <div className="py-6">
            <LoadingSpinner label="Loading verification status..." />
          </div>
        </AuthShell>
      }
    >
      <VerifyEmailCard />
    </React.Suspense>
  );
}
