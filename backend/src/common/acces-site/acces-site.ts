import { ForbiddenException } from '@nestjs/common';
import { Role } from '../../generated/prisma/enums.js';
import type { UtilisateurConnecte } from '../../auth/types/utilisateur-connecte.js';

/**
 * Cloisonnement des données par site (cahier des charges §2 et critère de validation n°4) :
 * un utilisateur ne voit que les données des sites auxquels il est affecté.
 * Le super administrateur voit tous les sites.
 */

/** Indique si l'utilisateur a le droit d'accéder aux données d'un site. */
export function peutAccederAuSite(utilisateur: UtilisateurConnecte, siteId: string): boolean {
  return utilisateur.role === Role.SUPER_ADMIN || utilisateur.siteIds.includes(siteId);
}

/** Lève une erreur 403 si l'utilisateur n'a pas accès au site. */
export function verifierAccesSite(utilisateur: UtilisateurConnecte, siteId: string): void {
  if (!peutAccederAuSite(utilisateur, siteId)) {
    throw new ForbiddenException("Vous n'avez pas accès aux données de ce site.");
  }
}

/**
 * Filtre à ajouter à toute requête Prisma sur une table qui a un champ siteId.
 *
 * @example
 * this.prisma.courrierEntrant.findMany({ where: { ...filtreParSites(utilisateur), statut: 'RECU' } })
 */
export function filtreParSites(utilisateur: UtilisateurConnecte): { siteId?: { in: string[] } } {
  if (utilisateur.role === Role.SUPER_ADMIN) {
    return {};
  }
  return { siteId: { in: utilisateur.siteIds } };
}
