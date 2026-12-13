import type { Societe } from '../../generated/prisma/client.js';
import type { TypeContrat } from '../../generated/prisma/enums.js';

/**
 * Entreprise cliente d'un site.
 *
 * Reflet de la table `Societe` (backend/prisma/schema.prisma).
 * Si un champ est ajouté au schéma, TypeScript signale qu'il manque ici.
 */
export class SocieteEntity implements Societe {
  id: string;
  siteId: string;
  raisonSociale: string;
  matriculeFiscal: string;
  email: string;
  telephone: string | null;
  numeroBureau: string | null;
  typeContrat: TypeContrat;
  actif: boolean;
  creeLe: Date;
  modifieLe: Date;

  constructor(donnees: Societe) {
    Object.assign(this, donnees);
  }
}
