'use client';

import * as React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

function isDomMutationError(error: Error): boolean {
  const msg = error.message || '';
  return (
    error.name === 'NotFoundError' ||
    msg.includes('removeChild') ||
    msg.includes('insertBefore')
  );
}

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error('Route error boundary caught:', error);
  }, [error]);

  const domMutation = isDomMutationError(error);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-12 dark:bg-[#080D18]">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-[#0F172A]">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-400">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          {domMutation
            ? 'Page layout changed unexpectedly'
            : 'Unable to display this page'}
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          {domMutation
            ? 'A browser extension (such as a translator or text assistant) modified the page while it was updating. Retry or reload to restore the view.'
            : error.message || 'An unexpected error occurred while rendering.'}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Button variant="primary" onClick={reset}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Try again
          </Button>
          <Button variant="outline" onClick={() => window.location.reload()}>
            Reload page
          </Button>
        </div>
      </div>
    </div>
  );
}
