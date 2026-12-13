import type { Metadata } from 'next';
import { PageMotDePasseOublie } from '@/features/auth/components/PageMotDePasseOublie';

export const metadata: Metadata = { title: "Mot de passe oublié · Mersoul'lina" };

export default function Page() {
  return <PageMotDePasseOublie />;
}
