import type { Metadata } from 'next';
import { ScanPage } from '@/features/pickups/components/ScanPage';

export const metadata: Metadata = { title: "Retraits · Mersoul'lina" };

export default function Page() {
  return <ScanPage />;
}
