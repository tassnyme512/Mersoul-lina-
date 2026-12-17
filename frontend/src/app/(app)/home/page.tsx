import type { Metadata } from 'next';
import { ComingSoonScreen } from '@/shared/ui';

export const metadata: Metadata = { title: "Accueil · Mersoul'lina" };

export default function Page() {
  return (
    <ComingSoonScreen
      title="Accueil"
      description="Les tâches du jour à l’accueil : arrivées à enregistrer, retraits, relances."
      task={6}
    />
  );
}
