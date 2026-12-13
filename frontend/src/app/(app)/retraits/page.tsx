import type { Metadata } from 'next';
import { EcranAVenir } from '@/shared/ui';

export const metadata: Metadata = { title: "Retraits · Mersoul'lina" };

export default function Page() {
  return (
    <EcranAVenir
      titre="Retraits"
      description="Scanner le QR code, vérifier l’identité et faire signer."
      tache={8}
    />
  );
}
