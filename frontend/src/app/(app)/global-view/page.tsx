import type { Metadata } from 'next';
import { GlobalViewScreen } from '@/features/dashboard/components/GlobalViewPage';

export const metadata: Metadata = { title: "Vue globale · Mersoul'lina" };

export default function Page() {
  return <GlobalViewScreen />;
}
