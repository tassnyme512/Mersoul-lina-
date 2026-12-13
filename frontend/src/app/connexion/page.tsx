import type { Metadata } from 'next';
import { PageConnexion } from '@/features/auth/components/PageConnexion';

export const metadata: Metadata = { title: "Connexion · Mersoul'lina" };

export default function Page() {
  return <PageConnexion />;
}
