import type { Metadata } from 'next';
import { PageNouveauCourrier } from '@/features/reception/components/PageNouveauCourrier';

export const metadata: Metadata = { title: "Nouveau courrier · Mersoul'lina" };

export default function Page() {
  return <PageNouveauCourrier />;
}
