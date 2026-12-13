import type { Transporteur } from '../../generated/prisma/client.js';

/**
 * Société de livraison. Facultative pour une lettre déposée à la main.
 *
 * Reflet de la table `Transporteur` (backend/prisma/schema.prisma).
 * Si un champ est ajouté au schéma, TypeScript signale qu'il manque ici.
 */
export class TransporteurEntity implements Transporteur {
  id: string;
  nom: string;
  urlSuivi: string | null;
  actif: boolean;

  constructor(donnees: Transporteur) {
    Object.assign(this, donnees);
  }
}
