import type { Metadata } from 'next';
import { OutgoingPage } from '@/features/outgoing/components/OutgoingPage';

export const metadata: Metadata = { title: "Courrier sortant · Mersoul'lina" };

export default function Page() {
  return <OutgoingPage />;
}
