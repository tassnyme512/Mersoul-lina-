/** Libellés français affichés dans l'interface (une seule source de vérité). */
import type { StatutCourrier, TypeCourrier, TypeNotification, TypePiece } from './enums';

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

export const TYPE_NOTIFICATION_LABELS: Record<TypeNotification, string> = {
  ARRIVEE: 'Arrivée',
  RELANCE_1: '1re relance',
  RELANCE_2: '2e relance',
  ALERTE_MANAGER: 'Alerte manager',
  CONFIRMATION_RETRAIT: 'Confirmation de retrait',
};

export const TYPE_PIECE_LABELS: Record<TypePiece, string> = {
  CIN: 'CIN',
  PASSEPORT: 'Passeport',
  PERMIS: 'Permis',
  CARTE_SEJOUR: 'Carte de séjour',
  AUTRE: 'Autre',
};
