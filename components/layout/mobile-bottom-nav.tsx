'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowLeftRight,
  LayoutDashboard,
  PieChart,
  Settings,
  Wallet,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ALL_NAV_ITEMS, type NavigationIconName } from '@/types';

const NAV_ICONS: Record<NavigationIconName, React.ElementType> = {
  'layout-dashboard': LayoutDashboard,
  'arrow-left-right': ArrowLeftRight,
  wallet: Wallet,
  'pie-chart': PieChart,
  settings: Settings,
};

export interface MobileBottomNavProps {
  activeHref: string;
  onNavigateStart: (href: string) => void;
}

export function MobileBottomNav({
  activeHref,
  onNavigateStart,
}: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Bottom navigation"
      className="fixed inset-x-0 bottom-0 z-30 flex min-h-16 items-center justify-around border-t border-slate-200 bg-white/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-xs md:hidden dark:border-slate-800 dark:bg-[#0B1220]/95"
    >
      {ALL_NAV_ITEMS.map((item) => {
        const Icon = NAV_ICONS[item.icon];
        const isActive =
          activeHref === item.href || activeHref.startsWith(`${item.href}/`);

        return (
          <Link
            key={item.id}
            href={item.href}
            prefetch={true}
            onClick={() => onNavigateStart(item.href)}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'flex min-h-[44px] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-medium transition-colors active:scale-95',
              isActive
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            )}
          >
            <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
