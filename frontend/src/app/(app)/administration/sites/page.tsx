import type { Metadata } from 'next';
import { SitesPage } from '@/features/administration/components/SitesPage';

export const metadata: Metadata = { title: "Sites et délais · Mersoul'lina" };

export default function Page() {
  return <SitesPage />;
}
