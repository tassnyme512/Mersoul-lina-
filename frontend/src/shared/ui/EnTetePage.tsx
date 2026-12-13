import type { ReactNode } from 'react';
import styles from './ui.module.css';

interface EnTetePageProps {
  titre: string;
  sousTitre?: string;
  /** Action principale, toujours en haut à droite (DESIGN.md §5). */
  actions?: ReactNode;
}

/** Titre de page (40 px) + sous-titre + action principale à droite. */
export function EnTetePage({ titre, sousTitre, actions }: EnTetePageProps) {
  return (
    <div className={styles.enTete}>
      <div className={styles.enTeteTitres}>
        <h1 className={styles.titrePage}>{titre}</h1>
        {sousTitre && <p className={styles.sousTitre}>{sousTitre}</p>}
      </div>
      {actions && <div className={styles.enTeteActions}>{actions}</div>}
    </div>
  );
}
