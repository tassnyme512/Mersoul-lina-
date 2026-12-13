import type { Metadata } from 'next';
import { EcranAVenir } from '@/shared/ui';

export const metadata: Metadata = { title: "Mon profil · Mersoul'lina" };

export default function Page() {
  return <EcranAVenir titre="Mon profil" description="Vos informations et vos sites." tache={11} />;
}
