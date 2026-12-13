import type { Metadata } from 'next';
import { EcranAVenir } from '@/shared/ui';

export const metadata: Metadata = { title: "Journal d'audit · Mersoul'lina" };

export default function Page() {
  return (
    <EcranAVenir
      titre="Journal d'audit"
      description="Historique de toutes les actions, en lecture seule."
      tache={11}
    />
  );
}
