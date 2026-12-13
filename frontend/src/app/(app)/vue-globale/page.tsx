import type { Metadata } from 'next';
import { EcranAVenir } from '@/shared/ui';

export const metadata: Metadata = { title: "Vue globale · Mersoul'lina" };

export default function Page() {
  return (
    <EcranAVenir
      titre="Vue globale"
      description="Activité de tous les sites : volumes, courriers en attente, retards."
      tache={10}
    />
  );
}
