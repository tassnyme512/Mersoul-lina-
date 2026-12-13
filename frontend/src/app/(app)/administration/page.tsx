import type { Metadata } from 'next';
import { EcranAVenir } from '@/shared/ui';

export const metadata: Metadata = { title: "Administration · Mersoul'lina" };

export default function Page() {
  return (
    <EcranAVenir
      titre="Administration"
      description="Équipe et droits, sites et délais, emplacements et transporteurs."
      tache={11}
    />
  );
}
