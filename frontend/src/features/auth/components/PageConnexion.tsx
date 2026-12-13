'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/shared/auth/AuthProvider';
import { PAGE_ACCUEIL } from '@/shared/auth/roles';
import { FormulaireConnexion } from './FormulaireConnexion';
import { PanneauMarque } from './PanneauMarque';
import styles from './connexion.module.css';

/** Écran de connexion complet. Un utilisateur déjà connecté est envoyé directement sur sa page d'accueil. */
export function PageConnexion() {
  const { utilisateur, chargement } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!chargement && utilisateur) {
      router.replace(PAGE_ACCUEIL[utilisateur.role]);
    }
  }, [chargement, utilisateur, router]);

  return (
    <main className={styles.page}>
      <PanneauMarque />
      <section className={styles.zoneFormulaire}>
        <FormulaireConnexion />
      </section>
    </main>
  );
}
