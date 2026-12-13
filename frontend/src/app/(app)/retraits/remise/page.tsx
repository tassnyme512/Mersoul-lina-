import { Suspense } from 'react';
import type { Metadata } from 'next';
import { PageRemise } from '@/features/retraits/components/PageRemise';

export const metadata: Metadata = { title: "Remise au comptoir · Mersoul'lina" };

/** /retraits/remise?courriers=<id>,<id>&qr=<id> */
export default function Page() {
  // Suspense : la liste des courriers est lue dans l'adresse, connue seulement dans le navigateur.
  return (
    <Suspense fallback={null}>
      <PageRemise />
    </Suspense>
  );
}
