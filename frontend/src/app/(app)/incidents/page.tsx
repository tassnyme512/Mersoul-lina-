import type { Metadata } from 'next';
import { EcranAVenir } from '@/shared/ui';

export const metadata: Metadata = { title: "Incidents · Mersoul'lina" };

export default function Page() {
  return (
    <EcranAVenir
      titre="Incidents"
      description="Colis endommagés, perdus ou mal adressés."
      tache={11}
    />
  );
}
