import * as React from 'react';
import { AccountsView } from '@/components/pages/accounts-view';
import { LoadingSkeleton } from '@/components/ui';

function AccountsFallback() {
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

export default function AccountsPage() {
  return (
    <React.Suspense fallback={<AccountsFallback />}>
      <AccountsView />
    </React.Suspense>
  );
}
