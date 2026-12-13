import type { Role } from '../../generated/prisma/enums.js';

/**
 * L'utilisateur qui fait la requête, tel qu'il est connu après vérification du jeton.
 * Disponible dans les contrôleurs avec le décorateur @UtilisateurCourant().
 */
export interface UtilisateurConnecte {
  id: string;
  email: string;
  nom: string;
  prenom: string;
  role: Role;
  /** Identifiants des sites auxquels l'utilisateur est affecté. */
  siteIds: string[];
}

/** Contenu du jeton JWT. On n'y met que l'identifiant : le reste est relu en base à chaque requête. */
export interface ContenuJeton {
  sub: string;
}
