'use client';

import * as React from 'react';
import Link from 'next/link';
import { Moon, Sun } from 'lucide-react';
import { BrandMark } from '@/components/layout/brand-mark';
import { useTheme } from '@/hooks/use-theme';

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="grid min-h-screen bg-slate-50 text-slate-900 lg:grid-cols-[1.05fr_0.95fr] dark:bg-[#080D18] dark:text-slate-100">
      <div className="relative hidden flex-col justify-between border-r border-slate-200 bg-white p-12 lg:flex dark:border-slate-800/80 dark:bg-[#0B1220]">
        <div>
          <Link href="/login" className="inline-flex rounded-lg">
            <BrandMark />
          </Link>
        </div>

        <div className="max-w-md space-y-6">
          <h1 className="font-display text-4xl font-semibold tracking-tight leading-[1.12] text-slate-900 dark:text-slate-100">
            Personal finance clarity, built to last.
          </h1>
          <p className="text-base leading-relaxed text-slate-600 dark:text-slate-400">
            Track accounts, monitor spending categories, and plan monthly budgets
            inside a private workspace scoped strictly to your account.
          </p>

          <div className="grid gap-4 border-t border-slate-200 pt-6 dark:border-slate-800">
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-sm font-medium text-slate-900 dark:text-slate-200">
                User-scoped storage
              </span>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                users/&#123;uid&#125;
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-sm font-medium text-slate-900 dark:text-slate-200">
                Authentication
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Email &amp; password · Google
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-sm font-medium text-slate-900 dark:text-slate-200">
                Security rules
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Default-deny · Verified writes
              </span>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-500">
          Fintrack · Private personal finance workspace
        </p>
      </div>

      <div className="flex flex-col justify-between p-6 sm:p-10">
        <div className="flex items-center justify-between lg:justify-end">
          <Link href="/login" className="lg:hidden">
            <BrandMark />
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
            }
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer transition-colors"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="mx-auto w-full max-w-sm py-8">
          <div className="mb-7 space-y-1.5">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              {title}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {subtitle}
            </p>
          </div>

          {children}

          <div className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
            {footer}
          </div>
        </div>

        <div className="h-4" aria-hidden="true" />
      </div>
    </div>
  );
}
