'use client';

import { useEffect, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/shared/auth/AuthProvider';
import { PAGE_ACCUEIL } from '@/shared/auth/roles';
import { Logo } from '@/shared/ui';
import { pageAutorisee } from '../menus';
import { BarreNavigation } from './BarreNavigation';
import styles from './navigation.module.css';

/**
 * Cadre commun à toutes les pages après connexion.
 * - Personne n'est connecté : retour à l'écran de connexion.
 * - La page n'est pas prévue pour ce rôle : retour à sa page d'accueil.
 * (Le backend refuse de toute façon les données non autorisées : ceci évite seulement d'afficher un écran inutile.)
 */
export function CadreApplication({ children }: { children: ReactNode }) {
  const { utilisateur, chargement } = useAuth();
  const router = useRouter();
  const cheminActuel = usePathname();
  const autorise = utilisateur ? pageAutorisee(utilisateur.role, cheminActuel) : false;

  useEffect(() => {
    if (chargement) return;
    if (!utilisateur) {
      router.replace('/connexion');
    } else if (!autorise) {
      router.replace(PAGE_ACCUEIL[utilisateur.role]);
    }
  }, [chargement, utilisateur, autorise, router]);

  if (chargement || !utilisateur || !autorise) {
    return (
      <div className={styles.chargement} aria-busy="true" aria-label="Chargement">
        <Logo taille={46} tailleNom={0} />
      </div>
    );
  }

  return (
    <div className={styles.cadre}>
      <BarreNavigation />
      <main className={styles.contenu}>{children}</main>
    </div>
  );
}
