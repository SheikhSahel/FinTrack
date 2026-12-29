'use client';

import * as React from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error('Global error boundary caught:', error);
  }, [error]);

  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="flex min-h-screen items-center justify-center bg-[#080D18] px-6 py-12 font-sans text-slate-100 antialiased"
      >
        <div className="w-full max-w-md rounded-xl border border-slate-800 bg-[#0F172A] p-8 text-center">
          <h1 className="text-lg font-semibold text-slate-100">
            Fintrack ran into an unexpected problem
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            {error.message ||
              'Reload the page to recover. If the issue persists, temporarily disable extensions that alter page content.'}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={reset}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-emerald-600 px-4 text-sm font-medium text-white hover:bg-emerald-500 cursor-pointer"
            >
              Try again
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-700 bg-transparent px-4 text-sm font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              Reload page
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
