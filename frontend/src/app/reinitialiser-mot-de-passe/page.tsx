import { Suspense } from 'react';
import type { Metadata } from 'next';
import { PageNouveauMotDePasse } from '@/features/auth/components/PageNouveauMotDePasse';

export const metadata: Metadata = { title: "Nouveau mot de passe · Mersoul'lina" };

/** Page ouverte depuis le lien de l'email « Mot de passe oublié » (?jeton=...). */
export default function Page() {
  // Suspense : le jeton est lu dans l'adresse, connue seulement dans le navigateur.
  return (
    <Suspense fallback={null}>
      <PageNouveauMotDePasse />
    </Suspense>
  );
}
