import type { Metadata } from 'next';
import { EcranAVenir } from '@/shared/ui';

export const metadata: Metadata = { title: "Sociétés · Mersoul'lina" };

export default function Page() {
  return (
    <EcranAVenir titre="Sociétés" description="Sociétés clientes et leurs membres." tache={11} />
  );
}
