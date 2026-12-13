import type { Metadata } from 'next';
import { EcranAVenir } from '@/shared/ui';

export const metadata: Metadata = { title: "Réception · Mersoul'lina" };

export default function Page() {
  return (
    <EcranAVenir
      titre="Réception"
      description="Enregistrer un nouveau courrier : type, destinataire, photos, emplacement."
      tache={6}
    />
  );
}
