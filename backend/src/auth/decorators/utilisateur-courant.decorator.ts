import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { UtilisateurConnecte } from '../types/utilisateur-connecte.js';

/**
 * Donne accès à l'utilisateur connecté dans un contrôleur.
 *
 * @example
 * @Get('moi')
 * moi(@UtilisateurCourant() utilisateur: UtilisateurConnecte) { ... }
 */
export const UtilisateurCourant = createParamDecorator(
  (_donnees: unknown, contexte: ExecutionContext): UtilisateurConnecte =>
    contexte.switchToHttp().getRequest().utilisateur,
);
