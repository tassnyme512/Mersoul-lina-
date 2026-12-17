import type { Metadata } from 'next';
import { ComingSoonScreen } from '@/shared/ui';

export const metadata: Metadata = { title: "Mon profil · Mersoul'lina" };

export default function Page() {
  return (
    <ComingSoonScreen title="Mon profil" description="Vos informations et vos sites." task={11} />
  );
}
