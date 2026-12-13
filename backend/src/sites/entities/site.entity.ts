import type { Site } from '../../generated/prisma/client.js';

/**
 * Bâtiment du réseau. Racine du modèle : presque toutes les données sont rattachées à un site.
 *
 * Reflet de la table `Site` (backend/prisma/schema.prisma).
 * Si un champ est ajouté au schéma, TypeScript signale qu'il manque ici.
 */
export class SiteEntity implements Site {
  id: string;
  /** Code court utilisé dans le numéro interne des courriers (ex. TUN → TUN-20261213-0001). */
  code: string;
  nom: string;
  adresse: string;
  ville: string;
  telephone: string | null;
  /** Horaires de retrait indiqués dans l'email de notification (NOT-01). */
  horairesRetrait: string | null;
  creeLe: Date;
  modifieLe: Date;

  constructor(donnees: Site) {
    Object.assign(this, donnees);
  }
}
