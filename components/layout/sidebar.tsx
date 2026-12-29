'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowLeftRight,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  PieChart,
  Settings,
  Wallet,
} from 'lucide-react';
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

export interface SidebarProps {
  collapsed: boolean;
  activeHref: string;
  onNavigateStart: (href: string) => void;
  onToggleCollapse: () => void;
}

export function Sidebar({
  collapsed,
  activeHref,
  onNavigateStart,
  onToggleCollapse,
}: SidebarProps) {
  const pathname = usePathname();
  const currentHref = activeHref || pathname;

  return (
    <aside
      aria-label="Primary navigation"
      className={cn(
        'hidden md:flex shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0B1220] transition-[width] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)]',
        collapsed ? 'w-[72px]' : 'w-[252px]'
      )}
    >
      <div
        className={cn(
          'flex h-16 shrink-0 items-center border-b border-slate-200 dark:border-slate-800',
          collapsed ? 'justify-center px-2' : 'justify-between px-4'
        )}
      >
        <Link
          href="/dashboard"
          prefetch={true}
          onClick={() => onNavigateStart('/dashboard')}
          aria-label="Fintrack dashboard"
          className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 rounded-lg"
        >
          <BrandMark collapsed={collapsed} />
        </Link>
        {!collapsed ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer transition-colors duration-100"
          >
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <nav className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-5">
        {NAVIGATION_GROUPS.map((group) => (
          <div key={group.id} className="flex flex-col gap-1">
            {!collapsed ? (
              <p className="mb-1.5 px-3 text-xs font-medium text-slate-600 dark:text-slate-400">
                {group.label}
              </p>
            ) : null}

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
                  onClick={() => onNavigateStart(item.href)}
                  aria-current={isActive ? 'page' : undefined}
                  title={collapsed ? item.label : undefined}
                  className={cn(
                    'flex h-10 items-center gap-3 rounded-lg text-sm font-medium transition-[background-color,color,transform] duration-100 active:scale-[0.985] whitespace-nowrap',
                    collapsed ? 'justify-center px-0' : 'px-3',
                    isActive
                      ? 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                  )}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                  {!collapsed ? (
                    <span className="truncate">{item.label}</span>
                  ) : null}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {collapsed ? (
        <div className="flex shrink-0 items-center justify-center border-t border-slate-200 p-3 dark:border-slate-800">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer"
          >
            <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </aside>
  );
}
