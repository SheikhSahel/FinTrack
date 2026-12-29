export type NavigationSectionId = 'main' | 'preferences';

export type NavigationIconName =
  | 'layout-dashboard'
  | 'arrow-left-right'
  | 'wallet'
  | 'pie-chart'
  | 'settings';

export interface NavigationItem {
  id: string;
  label: string;
  href: string;
  icon: NavigationIconName;
  description: string;
}

export interface NavigationGroup {
  id: NavigationSectionId;
  label: string;
  items: NavigationItem[];
}

export const NAVIGATION_GROUPS: NavigationGroup[] = [
  {
    id: 'main',
    label: 'Main',
    items: [
      {
        id: 'dashboard',
        label: 'Dashboard',
        href: '/dashboard',
        icon: 'layout-dashboard',
        description: 'Financial overview and cash flow summary',
      },
      {
        id: 'transactions',
        label: 'Transactions',
        href: '/transactions',
        icon: 'arrow-left-right',
        description: 'Income, expenses, and transfers',
      },
      {
        id: 'accounts',
        label: 'Accounts',
        href: '/accounts',
        icon: 'wallet',
        description: 'Connected bank, card, and cash balances',
      },
      {
        id: 'budgets',
        label: 'Budgets',
        href: '/budgets',
        icon: 'pie-chart',
        description: 'Monthly spending limits and tracking',
      },
    ],
  },
  {
    id: 'preferences',
    label: 'Preferences',
    items: [
      {
        id: 'settings',
        label: 'Settings',
        href: '/settings',
        icon: 'settings',
        description: 'Profile, currency, and workspace appearance',
      },
    ],
  },
];

export const ALL_NAV_ITEMS: NavigationItem[] = NAVIGATION_GROUPS.flatMap(
  (group) => group.items
);

export function getNavItemByPathname(pathname: string): NavigationItem | undefined {
  return ALL_NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );
}
