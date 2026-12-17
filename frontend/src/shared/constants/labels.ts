/** French labels shown in the interface (single source of truth). */
import type { ContractType, MailStatus, MailType, NotificationType, IdDocumentType } from './enums';

export const MAIL_STATUS_LABELS: Record<MailStatus, string> = {
  RECEIVED: 'Reçu',
  NOTIFIED: 'Notifié',
  REMINDED: 'Relancé',
  PICKED_UP: 'Retiré',
  TO_RETURN: 'À retourner',
  RETURNED: 'Retourné',
};

export const MAIL_TYPE_LABELS: Record<MailType, string> = {
  LETTER: 'Lettre',
  PARCEL: 'Colis',
  REGISTERED: 'Recommandé',
  GIFT: 'Cadeau',
  DOCUMENT_CONFIDENTIAL: 'Document confidentiel',
};

export const NOTIFICATION_TYPE_LABELS: Record<NotificationType, string> = {
  ARRIVAL: 'Arrivée',
  REMINDER_1: '1re relance',
  REMINDER_2: '2e relance',
  MANAGER_ALERT: 'Alerte manager',
  PICKUP_CONFIRMATION: 'Confirmation de retrait',
};

export const ID_DOCUMENT_TYPE_LABELS: Record<IdDocumentType, string> = {
  CIN: 'CIN',
  PASSPORT: 'Passeport',
  DRIVING_LICENSE: 'Permis',
  RESIDENCE_PERMIT: 'Carte de séjour',
  OTHER: 'Autre',
};

export const CONTRACT_LABELS: Record<ContractType, string> = {
  PRIVATE_OFFICE: 'Bureau privé',
  OPEN_SPACE: 'Open space',
  DOMICILIATION: 'Domiciliation',
};
