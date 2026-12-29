import { LoadingSkeleton } from '@/components/ui/states';

export default function AppRouteLoading() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading page">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between dark:border-slate-800">
        <div className="space-y-2.5">
          <LoadingSkeleton className="h-8 w-44" />
          <LoadingSkeleton className="h-4 w-80 max-w-full" />
        </div>
        <LoadingSkeleton className="h-10 w-36" />
      </div>

      <LoadingSkeleton className="h-64 w-full rounded-xl" />

      <div className="grid gap-4 md:grid-cols-3">
        <LoadingSkeleton className="h-28 w-full rounded-xl" />
        <LoadingSkeleton className="h-28 w-full rounded-xl" />
        <LoadingSkeleton className="h-28 w-full rounded-xl" />
      </div>
    </div>
  );
}
