'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/shared/auth/AuthProvider';
import { PAGE_ACCUEIL } from '@/shared/auth/roles';
import { Icone } from '@/shared/icones/Icone';
import { Logo, Panneau } from '@/shared/ui';
import { MENUS } from '../menus';
import { MenuCompte } from './MenuCompte';
import { SelecteurSite } from './SelecteurSite';
import styles from './navigation.module.css';

/** Barre de verre en haut de chaque écran : logo, menu du rôle, bascule de site, notifications, compte. */
export function BarreNavigation() {
  const { utilisateur } = useAuth();
  const cheminActuel = usePathname();
  if (!utilisateur) return null;

  return (
    <Panneau as="header" className={styles.barre}>
      <Link href={PAGE_ACCUEIL[utilisateur.role]} className={styles.lienLogo} aria-label="Accueil">
        <Logo />
      </Link>

      <nav aria-label="Navigation principale" className={styles.menu}>
        {MENUS[utilisateur.role].map((entree) => {
          const actif =
            cheminActuel === entree.chemin || cheminActuel.startsWith(`${entree.chemin}/`);
          return (
            <Link
              key={entree.chemin}
              href={entree.chemin}
              className={styles.entree}
              aria-current={actif ? 'page' : undefined}
            >
              {entree.libelle}
            </Link>
          );
        })}
      </nav>

      <div className={styles.actions}>
        <SelecteurSite />
        <Link href="/notifications" aria-label="Notifications" className={styles.rond}>
          <Icone nom="cloche" />
        </Link>
        <MenuCompte />
      </div>
    </Panneau>
  );
}
