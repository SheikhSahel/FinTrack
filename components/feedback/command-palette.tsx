'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeftRight,
  CornerDownLeft,
  Keyboard,
  LayoutDashboard,
  LogOut,
  Moon,
  PieChart,
  Plus,
  Search,
  Settings,
  Sun,
  Wallet,
} from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { cn } from '@/lib/utils';

interface CommandAction {
  id: string;
  group: 'Navigation' | 'Quick actions' | 'Preferences';
  label: string;
  keywords: string;
  icon: React.ElementType;
  shortcut?: string;
  run: () => void;
}

export interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigateStart: (href: string) => void;
  onOpenShortcuts: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onNavigateStart,
  onOpenShortcuts,
}: CommandPaletteProps) {
  const router = useRouter();
  const { logOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [query, setQuery] = React.useState('');
  const [selectedIndex, setSelectedIndex] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const navigate = React.useCallback(
    (href: string) => {
      onNavigateStart(href.split('?')[0] ?? href);
      router.push(href);
      onClose();
    },
    [onClose, onNavigateStart, router]
  );

  const actions = React.useMemo<CommandAction[]>(
    () => [
      {
        id: 'nav-dashboard',
        group: 'Navigation',
        label: 'Go to Dashboard',
        keywords: 'home overview net worth cash flow summary',
        icon: LayoutDashboard,
        shortcut: 'G D',
        run: () => navigate('/dashboard'),
      },
      {
        id: 'nav-transactions',
        group: 'Navigation',
        label: 'Go to Transactions',
        keywords: 'ledger income expense transfer history csv',
        icon: ArrowLeftRight,
        shortcut: 'G T',
        run: () => navigate('/transactions'),
      },
      {
        id: 'nav-accounts',
        group: 'Navigation',
        label: 'Go to Accounts',
        keywords: 'bank checking savings credit card investment cash balance',
        icon: Wallet,
        shortcut: 'G A',
        run: () => navigate('/accounts'),
      },
      {
        id: 'nav-budgets',
        group: 'Navigation',
        label: 'Go to Budgets',
        keywords: 'limits spending goals monthly cap',
        icon: PieChart,
        shortcut: 'G B',
        run: () => navigate('/budgets'),
      },
      {
        id: 'nav-settings',
        group: 'Navigation',
        label: 'Go to Settings',
        keywords: 'profile currency theme preferences account',
        icon: Settings,
        shortcut: 'G S',
        run: () => navigate('/settings'),
      },
      {
        id: 'act-new-tx',
        group: 'Quick actions',
        label: 'Add transaction',
        keywords: 'new log income expense transfer record',
        icon: Plus,
        run: () => navigate('/transactions?action=new'),
      },
      {
        id: 'act-new-account',
        group: 'Quick actions',
        label: 'Add account',
        keywords: 'new bank wallet credit savings checking',
        icon: Plus,
        run: () => navigate('/accounts?action=new'),
      },
      {
        id: 'act-new-budget',
        group: 'Quick actions',
        label: 'Create budget',
        keywords: 'new monthly spending cap limit',
        icon: Plus,
        run: () => navigate('/budgets?action=new'),
      },
      {
        id: 'pref-theme',
        group: 'Preferences',
        label: theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
        keywords: 'dark light appearance mode color',
        icon: theme === 'dark' ? Sun : Moon,
        run: () => {
          toggleTheme();
          onClose();
        },
      },
      {
        id: 'pref-shortcuts',
        group: 'Preferences',
        label: 'Keyboard shortcuts',
        keywords: 'help hotkeys keys commands',
        icon: Keyboard,
        shortcut: '?',
        run: () => {
          onClose();
          onOpenShortcuts();
        },
      },
      {
        id: 'pref-signout',
        group: 'Preferences',
        label: 'Sign out',
        keywords: 'logout exit session account',
        icon: LogOut,
        run: () => {
          onClose();
          void logOut().then(() => router.replace('/login'));
        },
      },
    ],
    [logOut, navigate, onClose, onOpenShortcuts, router, theme, toggleTheme]
  );

  const filtered = React.useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return actions;
    return actions.filter(
      (action) =>
        action.label.toLowerCase().includes(term) ||
        action.keywords.toLowerCase().includes(term) ||
        action.group.toLowerCase().includes(term)
    );
  }, [actions, query]);

  const clampedIndex = filtered.length === 0 ? 0 : Math.min(selectedIndex, filtered.length - 1);

  React.useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 20);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(focusTimer);
    };
  }, [open]);

  const handleClose = React.useCallback(() => {
    setQuery('');
    setSelectedIndex(0);
    onClose();
  }, [onClose]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      handleClose();
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setSelectedIndex((prev) =>
        filtered.length === 0 ? 0 : (prev + 1) % filtered.length
      );
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setSelectedIndex((prev) =>
        filtered.length === 0
          ? 0
          : (prev - 1 + filtered.length) % filtered.length
      );
      return;
    }
    if (event.key === 'Enter' && filtered[clampedIndex]) {
      event.preventDefault();
      const target = filtered[clampedIndex];
      setQuery('');
      setSelectedIndex(0);
      target.run();
    }
  };

  const groups: CommandAction['group'][] = [
    'Navigation',
    'Quick actions',
    'Preferences',
  ];

  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[12vh]">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={handleClose}
            aria-hidden="true"
            className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            initial={{ opacity: 0, scale: 0.98, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -6 }}
            transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/25 dark:border-slate-800 dark:bg-[#0F172A]"
          >
            <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <Search
                className="h-4 w-4 shrink-0 text-slate-400"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setSelectedIndex(0);
                }}
                onKeyDown={handleKeyDown}
                placeholder="Type a command or search routes..."
                aria-label="Search commands"
                className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
              />
              <kbd className="hidden rounded border border-slate-200 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 sm:inline dark:border-slate-700 dark:text-slate-400">
                Esc
              </kbd>
            </div>

            <div className="max-h-80 overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <p className="px-3 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  No matching commands for &ldquo;{query}&rdquo;.
                </p>
              ) : (
                groups.map((group) => {
                  const groupItems = filtered.filter(
                    (item) => item.group === group
                  );
                  if (groupItems.length === 0) return null;

                  return (
                    <div key={group} className="mb-2 last:mb-0">
                      <p className="px-3 py-1.5 text-xs font-medium text-slate-500 dark:text-slate-500">
                        {group}
                      </p>
                      {groupItems.map((action) => {
                        const globalIndex = filtered.indexOf(action);
                        const isSelected = globalIndex === clampedIndex;
                        const Icon = action.icon;

                        return (
                          <button
                            key={action.id}
                            type="button"
                            onMouseEnter={() => setSelectedIndex(globalIndex)}
                            onClick={() => {
                              setQuery('');
                              setSelectedIndex(0);
                              action.run();
                            }}
                            className={cn(
                              'flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors cursor-pointer',
                              isSelected
                                ? 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/70'
                            )}
                          >
                            <span className="flex min-w-0 items-center gap-2.5">
                              <Icon
                                className="h-4 w-4 shrink-0"
                                aria-hidden="true"
                              />
                              <span className="truncate">{action.label}</span>
                            </span>
                            {action.shortcut ? (
                              <kbd className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                                {action.shortcut}
                              </kbd>
                            ) : isSelected ? (
                              <CornerDownLeft
                                className="h-3.5 w-3.5 shrink-0 opacity-70"
                                aria-hidden="true"
                              />
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
