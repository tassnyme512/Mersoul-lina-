import type { StatutEnvoi } from '../constants/enums';
import styles from './ui.module.css';

/** Couleurs reprises des statuts de courrier (DESIGN.md : pas de nouvelle couleur). */
const APPARENCE: Record<StatutEnvoi, { libelle: string; cle: string }> = {
  EN_ATTENTE: { libelle: 'En attente', cle: 'recu' },
  ENVOYE: { libelle: 'Envoyé', cle: 'retire' },
  ECHEC: { libelle: 'Échec', cle: 'a-retourner' },
};

/** Statut d'envoi d'une notification : point coloré + libellé. */
export function PastilleEnvoi({ statut }: { statut: StatutEnvoi }) {
  const { libelle, cle } = APPARENCE[statut];
  return (
    <span
      className={styles.pastille}
      style={{ background: `var(--ml-status-${cle}-bg)`, color: `var(--ml-status-${cle}-fg)` }}
    >
      {libelle}
    </span>
  );
}
