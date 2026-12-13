import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from '../auth.service.js';
import { CLE_PUBLIC } from '../decorators/public.decorator.js';
import type { ContenuJeton } from '../types/utilisateur-connecte.js';

/**
 * 1er contrôle de chaque requête : l'utilisateur est-il connecté ?
 * Vérifie le jeton de l'en-tête "Authorization: Bearer <jeton>", puis place l'utilisateur
 * dans la requête. Appliqué à toutes les routes, sauf celles marquées @Public().
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly auth: AuthService,
  ) {}

  async canActivate(contexte: ExecutionContext): Promise<boolean> {
    const estPublique = this.reflector.getAllAndOverride<boolean>(CLE_PUBLIC, [
      contexte.getHandler(),
      contexte.getClass(),
    ]);
    if (estPublique) {
      return true;
    }

    const requete = contexte.switchToHttp().getRequest();
    const [type, jeton] = (requete.headers.authorization ?? '').split(' ');
    if (type !== 'Bearer' || !jeton) {
      throw new UnauthorizedException('Vous devez être connecté.');
    }

    let contenu: ContenuJeton;
    try {
      contenu = await this.jwt.verifyAsync<ContenuJeton>(jeton);
    } catch {
      throw new UnauthorizedException('Session expirée ou invalide. Veuillez vous reconnecter.');
    }

    const utilisateur = await this.auth.chargerUtilisateurConnecte(contenu.sub);
    if (!utilisateur) {
      throw new UnauthorizedException('Compte introuvable ou désactivé.');
    }

    requete.utilisateur = utilisateur;
    return true;
  }
}
