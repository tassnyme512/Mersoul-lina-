import type { Metadata } from 'next';
import { EcranVueGlobale } from '@/features/tableau-de-bord/components/PageVueGlobale';

export const metadata: Metadata = { title: "Vue globale · Mersoul'lina" };

export default function Page() {
  return <EcranVueGlobale />;
}
