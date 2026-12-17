import type { Metadata } from 'next';
import { DashboardScreen } from '@/features/dashboard/components/DashboardPage';

export const metadata: Metadata = { title: "Tableau de bord · Mersoul'lina" };

export default function Page() {
  return <DashboardScreen />;
}
