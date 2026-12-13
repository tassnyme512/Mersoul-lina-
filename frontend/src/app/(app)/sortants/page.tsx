import type { Metadata } from 'next';
import { EcranAVenir } from '@/shared/ui';

export const metadata: Metadata = { title: "Courrier sortant · Mersoul'lina" };

export default function Page() {
  return (
    <EcranAVenir
      titre="Courrier sortant"
      description="Envois expédiés par les sociétés depuis l’accueil."
      tache={11}
    />
  );
}
