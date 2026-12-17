import type { Metadata } from 'next';
import { TeamPage } from '@/features/administration/components/TeamPage';

export const metadata: Metadata = { title: "Équipe · Mersoul'lina" };

export default function Page() {
  return <TeamPage />;
}
