import type { ParametreSite } from '../../generated/prisma/client.js';

/**
 * Délais de relance propres à un site, en jours (REL-05).
 *
 * Reflet de la table `ParametreSite` (backend/prisma/schema.prisma).
 * Si un champ est ajouté au schéma, TypeScript signale qu'il manque ici.
 */
export class ParametreSiteEntity implements ParametreSite {
  id: string;
  siteId: string;
  delaiRelance1: number;
  delaiRelance2: number;
  delaiAlerteManager: number;
  delaiRetour: number;

  constructor(donnees: ParametreSite) {
    Object.assign(this, donnees);
  }
}
