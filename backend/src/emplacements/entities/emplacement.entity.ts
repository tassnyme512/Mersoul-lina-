import type { Emplacement } from '../../generated/prisma/client.js';

/**
 * Lieu de stockage physique à l'accueil (étagère, armoire sécurisée).
 *
 * Reflet de la table `Emplacement` (backend/prisma/schema.prisma).
 * Si un champ est ajouté au schéma, TypeScript signale qu'il manque ici.
 */
export class EmplacementEntity implements Emplacement {
  id: string;
  siteId: string;
  code: string;
  libelle: string;
  capacite: number;
  actif: boolean;

  constructor(donnees: Emplacement) {
    Object.assign(this, donnees);
  }
}
