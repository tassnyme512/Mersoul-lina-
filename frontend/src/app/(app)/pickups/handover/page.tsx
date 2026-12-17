import { Suspense } from 'react';
import type { Metadata } from 'next';
import { HandoverPage } from '@/features/pickups/components/HandoverPage';

export const metadata: Metadata = { title: "Remise au comptoir · Mersoul'lina" };

/** /retraits/remise?courriers=<id>,<id>&qr=<id> */
export default function Page() {
  // Suspense: the list of mails is read from the URL, which is only known in the browser.
  return (
    <Suspense fallback={null}>
      <HandoverPage />
    </Suspense>
  );
}
