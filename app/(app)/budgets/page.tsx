import * as React from 'react';
import { BudgetsView } from '@/components/pages/budgets-view';
import { LoadingSkeleton } from '@/components/ui';

function BudgetsFallback() {
  return (
    <div className="space-y-6">
      <LoadingSkeleton className="h-14 w-64" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <LoadingSkeleton className="h-24 w-full" />
        <LoadingSkeleton className="h-24 w-full" />
        <LoadingSkeleton className="h-24 w-full" />
        <LoadingSkeleton className="h-24 w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <LoadingSkeleton className="h-44 w-full" />
        <LoadingSkeleton className="h-44 w-full" />
        <LoadingSkeleton className="h-44 w-full" />
      </div>
    </div>
  );
}

export default function BudgetsPage() {
  return (
    <React.Suspense fallback={<BudgetsFallback />}>
      <BudgetsView />
    </React.Suspense>
  );
}
