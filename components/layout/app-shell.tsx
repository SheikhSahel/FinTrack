'use client';

import * as React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { EmailVerificationBanner } from '@/components/auth/email-verification-banner';
import { CommandPalette } from '@/components/feedback/command-palette';
import { ShortcutsDialog } from '@/components/feedback/shortcuts-dialog';
import { FinanceDataProvider } from '@/providers/finance-data-provider';
import { ALL_NAV_ITEMS } from '@/types';
import { AppHeader } from './header';
import { MobileBottomNav } from './mobile-bottom-nav';
import { MobileNav } from './mobile-nav';
import { Sidebar } from './sidebar';

const SIDEBAR_STORAGE_KEY = 'fintrack-sidebar-collapsed';
const SIDEBAR_EVENT = 'fintrack-sidebar-change';

function subscribeSidebar(callback: () => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === SIDEBAR_STORAGE_KEY) callback();
  };
  window.addEventListener('storage', handleStorage);
  window.addEventListener(SIDEBAR_EVENT, callback);
  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener(SIDEBAR_EVENT, callback);
  };
}

function getSidebarSnapshot(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const collapsed = React.useSyncExternalStore(
    subscribeSidebar,
    getSidebarSnapshot,
    () => false
  );
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [commandOpen, setCommandOpen] = React.useState(false);
  const [shortcutsOpen, setShortcutsOpen] = React.useState(false);
  const [pendingHref, setPendingHref] = React.useState<string | null>(null);
  const gSequenceRef = React.useRef<number>(0);

  // Pre-warm all primary workspace routes so clicks feel instantaneous.
  React.useEffect(() => {
    for (const item of ALL_NAV_ITEMS) {
      if (item.href !== pathname) {
        router.prefetch(item.href);
      }
    }
  }, [router, pathname]);

  const isNavigating =
    pendingHref !== null &&
    pendingHref !== pathname &&
    !pathname.startsWith(`${pendingHref}/`);

  const activeHref = isNavigating ? pendingHref : pathname;

  const handleNavigateStart = React.useCallback(
    (href: string) => {
      if (href !== pathname && !pathname.startsWith(`${href}/`)) {
        setPendingHref(href);
      }
    },
    [pathname]
  );

  // Global keyboard shortcuts: Cmd/Ctrl+K, ?, and G + D/T/A/B/S
  React.useEffect(() => {
    const ROUTE_KEYS: Record<string, string> = {
      d: '/dashboard',
      t: '/transactions',
      a: '/accounts',
      b: '/budgets',
      s: '/settings',
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandOpen((prev) => !prev);
        return;
      }

      if (isEditableElement(event.target) || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      const key = event.key.toLowerCase();
      if (event.key === '?' && !commandOpen) {
        event.preventDefault();
        setShortcutsOpen((prev) => !prev);
        return;
      }

      const now = Date.now();
      if (key === 'g') {
        gSequenceRef.current = now;
        return;
      }

      if (gSequenceRef.current && now - gSequenceRef.current < 900) {
        const destination = ROUTE_KEYS[key];
        gSequenceRef.current = 0;
        if (destination) {
          event.preventDefault();
          handleNavigateStart(destination);
          router.push(destination);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [commandOpen, handleNavigateStart, router]);

  const handleToggleCollapse = React.useCallback(() => {
    const next = !getSidebarSnapshot();
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage access errors.
    }
    window.dispatchEvent(new Event(SIDEBAR_EVENT));
  }, []);

  return (
    <FinanceDataProvider>
      <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-[#080D18] dark:text-slate-100">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-emerald-600 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
        >
          Skip to main content
        </a>

        <Sidebar
          collapsed={collapsed}
          activeHref={activeHref}
          onNavigateStart={handleNavigateStart}
          onToggleCollapse={handleToggleCollapse}
        />
        <MobileNav
          open={mobileOpen}
          activeHref={activeHref}
          onNavigateStart={handleNavigateStart}
          onClose={() => setMobileOpen(false)}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <AppHeader
            activeHref={activeHref}
            isNavigating={isNavigating}
            onNavigateStart={handleNavigateStart}
            onOpenCommandPalette={() => setCommandOpen(true)}
            onOpenMobileNav={() => setMobileOpen(true)}
          />
          <EmailVerificationBanner />
          <main
            id="main-content"
            className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:px-6 md:py-8 md:pb-10"
          >
            {children}
          </main>
        </div>

        <MobileBottomNav
          activeHref={activeHref}
          onNavigateStart={handleNavigateStart}
        />

        <CommandPalette
          open={commandOpen}
          onClose={() => setCommandOpen(false)}
          onNavigateStart={handleNavigateStart}
          onOpenShortcuts={() => setShortcutsOpen(true)}
        />

        <ShortcutsDialog
          open={shortcutsOpen}
          onClose={() => setShortcutsOpen(false)}
        />
      </div>
    </FinanceDataProvider>
  );
}
