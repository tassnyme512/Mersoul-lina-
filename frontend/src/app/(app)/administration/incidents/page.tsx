import type { Metadata } from 'next';
import { IncidentsPage } from '@/features/incidents/components/IncidentsPage';

export const metadata: Metadata = { title: "Incidents · Mersoul'lina" };

export default function Page() {
  return <IncidentsPage />;
}
