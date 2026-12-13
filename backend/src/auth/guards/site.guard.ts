import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { verifierAccesSite } from '../../common/acces-site/acces-site.js';
import type { UtilisateurConnecte } from '../types/utilisateur-connecte.js';

/**
 * 3e contrôle : l'utilisateur a-t-il accès au site demandé ?
 * Si la requête contient un siteId (dans l'adresse, les paramètres ou le corps),
 * on vérifie qu'il fait partie des sites de l'utilisateur. Sinon : erreur 403.
 *
 * Pour les listes (sans siteId), les services filtrent avec filtreParSites().
 */
@Injectable()
export class SiteGuard implements CanActivate {
  canActivate(contexte: ExecutionContext): boolean {
    const requete = contexte.switchToHttp().getRequest();
    const utilisateur: UtilisateurConnecte | undefined = requete.utilisateur;
    if (!utilisateur) {
      return true; // Route publique : rien à vérifier.
    }

    const siteIds = [requete.params?.siteId, requete.query?.siteId, requete.body?.siteId].filter(
      (valeur): valeur is string => typeof valeur === 'string' && valeur.length > 0,
    );
    for (const siteId of siteIds) {
      verifierAccesSite(utilisateur, siteId);
    }
    return true;
  }
}
