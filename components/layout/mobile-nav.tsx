'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowLeftRight,
  LayoutDashboard,
  PieChart,
  Settings,
  Wallet,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { cn } from '@/lib/utils';
import { NAVIGATION_GROUPS, type NavigationIconName } from '@/types';
import { BrandMark } from './brand-mark';

const NAV_ICONS: Record<NavigationIconName, React.ElementType> = {
  'layout-dashboard': LayoutDashboard,
  'arrow-left-right': ArrowLeftRight,
  wallet: Wallet,
  'pie-chart': PieChart,
  settings: Settings,
};

export interface MobileNavProps {
  open: boolean;
  activeHref: string;
  onNavigateStart: (href: string) => void;
  onClose: () => void;
}

export function MobileNav({
  open,
  activeHref,
  onNavigateStart,
  onClose,
}: MobileNavProps) {
  const pathname = usePathname();
  const currentHref = activeHref || pathname;

  React.useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={onClose}
            aria-hidden="true"
            className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs"
          />

          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-y-0 left-0 z-10 flex w-[272px] max-w-[82vw] flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0B1220]"
          >
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
              <Link
                href="/dashboard"
                prefetch={true}
                onClick={() => {
                  onNavigateStart('/dashboard');
                  onClose();
                }}
              >
                <BrandMark />
              </Link>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close navigation menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <nav className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-5">
              {NAVIGATION_GROUPS.map((group) => (
                <div key={group.id} className="flex flex-col gap-1">
                  <p className="mb-1.5 px-3 text-xs font-medium text-slate-600 dark:text-slate-400">
                    {group.label}
                  </p>

                  {group.items.map((item) => {
                    const Icon = NAV_ICONS[item.icon];
                    const isActive =
                      currentHref === item.href ||
                      currentHref.startsWith(`${item.href}/`);

                    return (
                      <Link
                        key={item.id}
                        href={item.href}
                        prefetch={true}
                        onClick={() => {
                          onNavigateStart(item.href);
                          onClose();
                        }}
                        aria-current={isActive ? 'page' : undefined}
                        className={cn(
                          'flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-[background-color,color,transform] duration-100 active:scale-[0.985] whitespace-nowrap',
                          isActive
                            ? 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                            : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                        )}
                      >
                        <Icon
                          className="h-[18px] w-[18px] shrink-0"
                          aria-hidden="true"
                        />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              ))}
            </nav>
          </motion.aside>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
