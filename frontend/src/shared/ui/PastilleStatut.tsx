import type { StatutCourrier } from '../constants/enums';
import { STATUT_COURRIER_LABELS } from '../constants/labels';
import styles from './ui.module.css';

/** Variables CSS de chaque statut (DESIGN.md §2 : ne jamais inventer de nouvelle couleur). */
const COULEURS: Record<StatutCourrier, string> = {
  RECU: 'recu',
  NOTIFIE: 'notifie',
  RELANCE: 'relance',
  RETIRE: 'retire',
  A_RETOURNER: 'a-retourner',
  RETOURNE: 'retourne',
};

/** Pastille de statut d'un courrier : point coloré + libellé (le sens ne passe jamais par la couleur seule). */
export function PastilleStatut({ statut }: { statut: StatutCourrier }) {
  const cle = COULEURS[statut];
  return (
    <span
      className={styles.pastille}
      style={{ background: `var(--ml-status-${cle}-bg)`, color: `var(--ml-status-${cle}-fg)` }}
    >
      {STATUT_COURRIER_LABELS[statut]}
    </span>
  );
}
