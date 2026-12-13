import type { Utilisateur } from '../../generated/prisma/client.js';
import type { Role } from '../../generated/prisma/enums.js';

/**
 * Personnel du coworking disposant d'un compte (super admin, manager, réceptionniste).
 *
 * Reflet de la table `Utilisateur` (backend/prisma/schema.prisma).
 * Si un champ est ajouté au schéma, TypeScript signale qu'il manque ici.
 * Le mot de passe n'est volontairement pas exposé : cette classe sert aux réponses de l'API.
 */
export class UtilisateurEntity implements Omit<Utilisateur, 'motDePasse'> {
  id: string;
  nom: string;
  prenom: string;
  email: string;
  role: Role;
  actif: boolean;
  creeLe: Date;
  modifieLe: Date;

  constructor(donnees: Omit<Utilisateur, 'motDePasse'>) {
    Object.assign(this, donnees);
  }
}
