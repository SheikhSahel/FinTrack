'use client';

import * as React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readableMessage = error.message || 'An unexpected error occurred.';
    if (
      error.name === 'NotFoundError' ||
      readableMessage.includes('removeChild') ||
      readableMessage.includes('insertBefore')
    ) {
      return {
        hasError: true,
        message:
          'A browser extension (such as a translator or text assistant) modified the page while it was updating. Try again or reload to restore the view.',
      };
    }
    try {
      const parsed = JSON.parse(error.message) as {
        error?: string;
        operationType?: string;
        path?: string | null;
      };
      if (parsed.error && parsed.operationType) {
        readableMessage = `Database ${parsed.operationType} error${parsed.path ? ` at ${parsed.path}` : ''}: ${parsed.error}`;
      }
    } catch {
      // Keep original message when not a JSON FirestoreErrorInfo payload.
    }

    return { hasError: true, message: readableMessage };
  }

  componentDidCatch(error: Error): void {
    console.error('Unhandled application error:', error);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, message: '' });
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-12 dark:bg-[#080D18]">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-[#0F172A]">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-400">
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              {this.state.message}
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <Button variant="primary" onClick={this.handleReset}>
                Try again
              </Button>
              <Button
                variant="outline"
                onClick={() => window.location.assign('/dashboard')}
              >
                Reload dashboard
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
