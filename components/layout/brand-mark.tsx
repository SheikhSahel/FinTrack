import { TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';

export function BrandMark({
  collapsed = false,
  className,
}: {
  collapsed?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('flex items-center gap-2.5 min-w-0', className)}>
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
        <TrendingUp className="h-4.5 w-4.5" aria-hidden="true" />
      </div>
      {!collapsed ? (
        <span className="font-display text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
          Fintrack
        </span>
      ) : null}
    </div>
  );
}
