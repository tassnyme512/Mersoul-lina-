/** Libellés français affichés dans l'interface (une seule source de vérité). */
import type { StatutCourrier, TypeCourrier } from './enums';

export const STATUT_COURRIER_LABELS: Record<StatutCourrier, string> = {
  RECU: 'Reçu',
  NOTIFIE: 'Notifié',
  RELANCE: 'Relancé',
  RETIRE: 'Retiré',
  A_RETOURNER: 'À retourner',
  RETOURNE: 'Retourné',
};

export const TYPE_COURRIER_LABELS: Record<TypeCourrier, string> = {
  LETTRE: 'Lettre',
  COLIS: 'Colis',
  RECOMMANDE: 'Recommandé',
  CADEAU: 'Cadeau',
  DOCUMENT_CONFIDENTIEL: 'Document confidentiel',
};
