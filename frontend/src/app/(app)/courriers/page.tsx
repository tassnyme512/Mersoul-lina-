import type { Metadata } from 'next';
import { EcranAVenir } from '@/shared/ui';

export const metadata: Metadata = { title: "Courriers · Mersoul'lina" };

export default function Page() {
  return (
    <EcranAVenir
      titre="Courriers"
      description="Tous les courriers du site, avec leur statut et leur emplacement."
      tache={6}
    />
  );
}
