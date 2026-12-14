import type { Metadata } from 'next';
import { PageRelances } from '@/features/relances/components/PageRelances';

export const metadata: Metadata = { title: "Relances · Mersoul'lina" };

export default function Page() {
  return <PageRelances />;
}
