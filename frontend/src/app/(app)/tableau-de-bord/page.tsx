import type { Metadata } from 'next';
import { EcranTableauDeBord } from '@/features/tableau-de-bord/components/PageTableauDeBord';

export const metadata: Metadata = { title: "Tableau de bord · Mersoul'lina" };

export default function Page() {
  return <EcranTableauDeBord />;
}
