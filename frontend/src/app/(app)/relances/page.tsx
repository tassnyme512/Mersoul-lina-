import type { Metadata } from 'next';
import { EcranAVenir } from '@/shared/ui';

export const metadata: Metadata = { title: "Relances · Mersoul'lina" };

export default function Page() {
  return (
    <EcranAVenir
      titre="Relances"
      description="Courriers non retirés : relances J+3 et J+7, alerte J+10, retour J+15."
      tache={9}
    />
  );
}
