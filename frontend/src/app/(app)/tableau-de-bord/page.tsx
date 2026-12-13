import type { Metadata } from 'next';
import { EcranAVenir } from '@/shared/ui';

export const metadata: Metadata = { title: "Tableau de bord · Mersoul'lina" };

export default function Page() {
  return (
    <EcranAVenir
      titre="Tableau de bord"
      description="Indicateurs du site : volume reçu, courriers en attente, temps moyen de retrait."
      tache={10}
    />
  );
}
