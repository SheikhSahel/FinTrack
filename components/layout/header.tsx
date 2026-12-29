'use client';

import * as React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  ChevronDown,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { getNavItemByPathname } from '@/types';

export interface AppHeaderProps {
  activeHref: string;
  isNavigating: boolean;
  onNavigateStart: (href: string) => void;
  onOpenCommandPalette: () => void;
  onOpenMobileNav: () => void;
}

function getInitials(name: string | null | undefined, email: string | null | undefined): string {
  const source = name?.trim() || email?.split('@')[0] || 'U';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function AppHeader({
  activeHref,
  isNavigating,
  onNavigateStart,
  onOpenCommandPalette,
  onOpenMobileNav,
}: AppHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, logOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [signingOut, setSigningOut] = React.useState(false);

  const activeNav = getNavItemByPathname(activeHref || pathname);
  const displayName =
    profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Account';
  const initials = getInitials(displayName, user?.email);

  const handleSignOut = async (close: () => void) => {
    setSigningOut(true);
    close();
    try {
      await logOut();
      router.replace('/login');
    } catch (error) {
      console.error('Sign out failed:', error);
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs md:px-6 dark:border-slate-800 dark:bg-[#0B1220]/95">
      {isNavigating ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-[-1px] h-[2px] overflow-hidden"
        >
          <div className="h-full w-full bg-emerald-500 animate-nav-progress" />
        </div>
      ) : null}

      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 md:hidden dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer transition-colors duration-100"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="flex min-w-0 items-center gap-2 text-sm">
          <span className="hidden text-slate-500 sm:inline dark:text-slate-400">
            Fintrack
          </span>
          <span
            aria-hidden="true"
            className="hidden text-slate-400 sm:inline dark:text-slate-600"
          >
            /
          </span>
          <span className="truncate font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            {activeNav?.label ?? 'Workspace'}
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          aria-label="Open command palette"
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-[#080D18] dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-slate-100 cursor-pointer transition-[background-color,color,transform] duration-100 active:scale-[0.985] whitespace-nowrap shrink-0"
        >
          <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Search</span>
          <kbd className="hidden rounded border border-slate-300 px-1 py-0.2 font-mono text-[10px] text-slate-600 md:inline dark:border-slate-700 dark:text-slate-400">
            ⌘K
          </kbd>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={
            theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
          }
          title={
            theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
          }
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer transition-[background-color,color,transform] duration-100 active:scale-95"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Moon className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

        <DropdownMenu
          align="right"
          trigger={({ toggle, ariaProps }) => (
            <button
              type="button"
              onClick={toggle}
              {...ariaProps}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-transparent px-2.5 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800/80 cursor-pointer transition-[background-color,color,transform] duration-100 active:scale-[0.985] whitespace-nowrap shrink-0"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-emerald-600/15 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                {initials}
              </span>
              <span className="hidden max-w-[140px] truncate sm:inline">
                {displayName}
              </span>
              <ChevronDown
                className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400"
                aria-hidden="true"
              />
            </button>
          )}
        >
          {(close) => (
            <div>
              <div className="px-3 py-2">
                <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                  {displayName}
                </p>
                {user?.email ? (
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {user.email}
                  </p>
                ) : null}
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => {
                  close();
                  onNavigateStart('/settings');
                  router.push('/settings');
                }}
              >
                <Settings className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                <span>Settings</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  close();
                  onNavigateStart('/accounts');
                  router.push('/accounts');
                }}
              >
                <UserIcon className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                <span>Accounts</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                destructive
                disabled={signingOut}
                onClick={() => void handleSignOut(close)}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
              </DropdownMenuItem>
            </div>
          )}
        </DropdownMenu>
      </div>
    </header>
  );
}
