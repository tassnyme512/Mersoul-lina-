import type { Metadata } from 'next';
import { HomePage } from '@/features/home/components/HomePage';

export const metadata: Metadata = { title: "Accueil · Mersoul'lina" };

export default function Page() {
  return <HomePage />;
}
