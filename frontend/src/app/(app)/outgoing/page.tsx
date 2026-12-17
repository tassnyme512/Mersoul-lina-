import type { Metadata } from 'next';
import { ComingSoonScreen } from '@/shared/ui';

export const metadata: Metadata = { title: "Courrier sortant · Mersoul'lina" };

export default function Page() {
  return (
    <ComingSoonScreen
      title="Courrier sortant"
      description="Envois expédiés par les sociétés depuis l’accueil."
      task={11}
    />
  );
}
