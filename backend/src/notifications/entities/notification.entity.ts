import type { Notification } from '../../generated/prisma/client.js';
import type { Canal, StatutEnvoi, TypeNotification } from '../../generated/prisma/enums.js';

/**
 * Historique de chaque message envoyé (NOT-03).
 *
 * Reflet de la table `Notification` (backend/prisma/schema.prisma).
 * Si un champ est ajouté au schéma, TypeScript signale qu'il manque ici.
 */
export class NotificationEntity implements Notification {
  id: string;
  courrierId: string | null;
  destinataireEmail: string;
  canal: Canal;
  type: TypeNotification;
  statutEnvoi: StatutEnvoi;
  /** Nombre d'essais d'envoi (3 au plus automatiquement). */
  tentatives: number;
  erreur: string | null;
  dateEnvoi: Date;

  constructor(donnees: Notification) {
    Object.assign(this, donnees);
  }
}
