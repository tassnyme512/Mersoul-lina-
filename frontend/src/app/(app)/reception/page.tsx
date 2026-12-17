import type { Metadata } from 'next';
import { NewMailPage } from '@/features/reception/components/NewMailPage';

export const metadata: Metadata = { title: "Nouveau courrier · Mersoul'lina" };

export default function Page() {
  return <NewMailPage />;
}
