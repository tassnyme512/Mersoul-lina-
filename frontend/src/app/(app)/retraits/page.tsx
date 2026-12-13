import type { Metadata } from 'next';
import { PageScan } from '@/features/retraits/components/PageScan';

export const metadata: Metadata = { title: "Retraits · Mersoul'lina" };

export default function Page() {
  return <PageScan />;
}
