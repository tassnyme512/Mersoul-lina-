import type { ReactNode } from 'react';
import { Icone } from '../icones/Icone';
import styles from './ui.module.css';

interface AlerteProps {
  children: ReactNode;
  /** « erreur » (par défaut) ou « succes » : confirmation d'une action réussie. */
  ton?: 'erreur' | 'succes';
}

/** Message visible (icône + texte : le sens ne passe jamais par la couleur seule). */
export function Alerte({ children, ton = 'erreur' }: AlerteProps) {
  const succes = ton === 'succes';
  return (
    <div
      role={succes ? 'status' : 'alert'}
      className={`${styles.alerte} ${succes ? styles.alerteSucces : ''}`}
    >
      <Icone nom={succes ? 'coche' : 'alerte'} taille={18} />
      <span>{children}</span>
    </div>
  );
}
