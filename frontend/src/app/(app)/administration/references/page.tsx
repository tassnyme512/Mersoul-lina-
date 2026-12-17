import type { Metadata } from 'next';
import { ReferencesPage } from '@/features/administration/components/ReferencesPage';

export const metadata: Metadata = { title: "Emplacements et transporteurs · Mersoul'lina" };

export default function Page() {
  return <ReferencesPage />;
}
