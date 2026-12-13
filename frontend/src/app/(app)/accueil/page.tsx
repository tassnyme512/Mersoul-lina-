import type { Metadata } from 'next';
import { EcranAVenir } from '@/shared/ui';

export const metadata: Metadata = { title: "Accueil · Mersoul'lina" };

export default function Page() {
  return (
    <EcranAVenir
      titre="Accueil"
      description="Les tâches du jour à l’accueil : arrivées à enregistrer, retraits, relances."
      tache={6}
    />
  );
}
