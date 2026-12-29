import type { Metadata } from 'next';
import { DashboardView } from '@/components/pages/dashboard-view';

export const metadata: Metadata = {
  title: 'Dashboard · Fintrack',
};

export default function DashboardPage() {
  return <DashboardView />;
}
