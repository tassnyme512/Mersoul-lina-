import type { Metadata } from 'next';
import { ProofPage } from '@/features/pickups/components/ProofPage';

export const metadata: Metadata = { title: "Preuve de retrait · Mersoul'lina" };

/** /pickups/proof/[id]: available to every role (menus.ts), on their sites. */
export default async function Page({ params }: PageProps<'/pickups/proof/[id]'>) {
  const { id } = await params;
  return <ProofPage id={id} />;
}
