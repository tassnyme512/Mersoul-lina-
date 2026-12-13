import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Role } from '../../generated/prisma/enums.js';
import { CLE_ROLES } from '../decorators/roles.decorator.js';
import type { UtilisateurConnecte } from '../types/utilisateur-connecte.js';

/**
 * 2e contrôle : le rôle de l'utilisateur lui permet-il cette action ?
 * Ne s'applique qu'aux routes marquées @Roles(...).
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(contexte: ExecutionContext): boolean {
    const rolesAutorises = this.reflector.getAllAndOverride<Role[]>(CLE_ROLES, [
      contexte.getHandler(),
      contexte.getClass(),
    ]);
    if (!rolesAutorises || rolesAutorises.length === 0) {
      return true;
    }

    const utilisateur: UtilisateurConnecte | undefined = contexte
      .switchToHttp()
      .getRequest().utilisateur;
    if (!utilisateur || !rolesAutorises.includes(utilisateur.role)) {
      throw new ForbiddenException('Votre rôle ne permet pas cette action.');
    }
    return true;
  }
}
