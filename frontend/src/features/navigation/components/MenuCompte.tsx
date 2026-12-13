'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/shared/auth/AuthProvider';
import { LIBELLES_ROLE } from '@/shared/auth/roles';
import { Icone } from '@/shared/icones/Icone';
import { Avatar } from '@/shared/ui';
import styles from './navigation.module.css';

/** Pastille du compte (rôle + initiales) qui ouvre un petit menu : profil, déconnexion. */
export function MenuCompte() {
  const { utilisateur, deconnexion } = useAuth();
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const zone = useRef<HTMLDivElement>(null);

  // Fermer le menu en cliquant ailleurs ou avec la touche Échap.
  useEffect(() => {
    if (!ouvert) return;
    const fermerSiDehors = (e: MouseEvent) => {
      if (!zone.current?.contains(e.target as Node)) setOuvert(false);
    };
    const fermerAvecEchap = (e: KeyboardEvent) => e.key === 'Escape' && setOuvert(false);
    document.addEventListener('mousedown', fermerSiDehors);
    document.addEventListener('keydown', fermerAvecEchap);
    return () => {
      document.removeEventListener('mousedown', fermerSiDehors);
      document.removeEventListener('keydown', fermerAvecEchap);
    };
  }, [ouvert]);

  if (!utilisateur) return null;

  function seDeconnecter() {
    deconnexion();
    router.replace('/connexion');
  }

  return (
    <div className={styles.compte} ref={zone}>
      <button
        type="button"
        className={styles.boutonCompte}
        aria-label="Mon compte"
        aria-expanded={ouvert}
        onClick={() => setOuvert((valeur) => !valeur)}
      >
        {LIBELLES_ROLE[utilisateur.role]}
        <Avatar prenom={utilisateur.prenom} nom={utilisateur.nom} />
      </button>

      {ouvert && (
        <div className={styles.menuCompte} role="menu">
          <div className={styles.identite}>
            <strong>
              {utilisateur.prenom} {utilisateur.nom}
            </strong>
            <span>{utilisateur.email}</span>
          </div>
          <Link
            href="/profil"
            className={styles.actionCompte}
            role="menuitem"
            onClick={() => setOuvert(false)}
          >
            Mon profil
          </Link>
          <button
            type="button"
            className={styles.actionCompte}
            role="menuitem"
            onClick={seDeconnecter}
          >
            <Icone nom="deconnexion" />
            Se déconnecter
          </button>
        </div>
      )}
    </div>
  );
}
