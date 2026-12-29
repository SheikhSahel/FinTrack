import * as React from 'react';
import { TransactionsView } from '@/components/pages/transactions-view';
import { LoadingSkeleton } from '@/components/ui';

function TransactionsFallback() {
  return (
    <div className="space-y-6">
      <LoadingSkeleton className="h-14 w-64" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <LoadingSkeleton className="h-20 w-full" />
        <LoadingSkeleton className="h-20 w-full" />
        <LoadingSkeleton className="h-20 w-full" />
        <LoadingSkeleton className="h-20 w-full" />
      </div>
      <LoadingSkeleton className="h-16 w-full" />
      <LoadingSkeleton className="h-72 w-full" />
    </div>
  );
}

export default function TransactionsPage() {
  return (
    <React.Suspense fallback={<TransactionsFallback />}>
      <TransactionsView />
    </React.Suspense>
  );
}
