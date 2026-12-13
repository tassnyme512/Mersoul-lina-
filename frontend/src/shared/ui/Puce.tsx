import type { ButtonHTMLAttributes } from 'react';
import styles from './ui.module.css';

interface PuceProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  actif?: boolean;
  /** Nombre affiché à droite du libellé (ex. « Notifiés 15 »). */
  compteur?: number;
}

/** Puce cliquable : filtres de liste, choix du transporteur, du membre… (DESIGN.md §4). */
export function Puce({ actif = false, compteur, children, className = '', ...props }: PuceProps) {
  return (
    <button
      type="button"
      className={`${styles.puce} ${className}`.trim()}
      aria-pressed={actif}
      {...props}
    >
      {children}
      {compteur !== undefined && <span className={styles.puceCompteur}>{compteur}</span>}
    </button>
  );
}
