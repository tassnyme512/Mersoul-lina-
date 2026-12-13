import type { ReactNode } from 'react';
import { Icone } from '../icones/Icone';
import styles from './ui.module.css';

/** Message d'erreur visible (icône + texte : le sens ne passe jamais par la couleur seule). */
export function Alerte({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className={styles.alerte}>
      <Icone nom="alerte" taille={18} />
      <span>{children}</span>
    </div>
  );
}
