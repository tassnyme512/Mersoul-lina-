import type { Membre } from '../../generated/prisma/client.js';

/**
 * Salarié d'une société, destinataire des courriers. N'a pas de compte au MVP.
 *
 * Reflet de la table `Membre` (backend/prisma/schema.prisma).
 * Si un champ est ajouté au schéma, TypeScript signale qu'il manque ici.
 */
export class MembreEntity implements Membre {
  id: string;
  societeId: string;
  nom: string;
  prenom: string;
  email: string;
  telephone: string | null;
  actif: boolean;
  creeLe: Date;
  modifieLe: Date;

  constructor(donnees: Membre) {
    Object.assign(this, donnees);
  }
}
