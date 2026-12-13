import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, tap } from 'rxjs';
import { AuditService } from './audit.service.js';
import { CLE_AUDIT_ENTITE, CLE_SANS_AUDIT } from './decorators/audit.decorators.js';
import type { UtilisateurConnecte } from '../auth/types/utilisateur-connecte.js';

/** Méthode HTTP → nom de l'action inscrit dans le journal. */
const ACTIONS: Record<string, string> = {
  POST: 'CREATION',
  PUT: 'MODIFICATION',
  PATCH: 'MODIFICATION',
  DELETE: 'SUPPRESSION',
};

/**
 * Enregistre automatiquement dans le journal d'audit chaque action qui modifie des données
 * (POST, PUT, PATCH, DELETE), une fois qu'elle a réussi. Les simples lectures (GET) ne sont pas tracées.
 *
 * Enregistré : l'auteur, l'action, l'entité, son identifiant, le site, l'adresse IP et le résultat.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly audit: AuditService,
    private readonly reflector: Reflector,
  ) {}

  intercept(contexte: ExecutionContext, suite: CallHandler): Observable<unknown> {
    const requete = contexte.switchToHttp().getRequest();
    const action = ACTIONS[requete.method as string];
    const ignorer = this.reflector.getAllAndOverride<boolean>(CLE_SANS_AUDIT, [
      contexte.getHandler(),
      contexte.getClass(),
    ]);

    if (!action || ignorer) {
      return suite.handle();
    }

    const entite =
      this.reflector.getAllAndOverride<string>(CLE_AUDIT_ENTITE, [
        contexte.getHandler(),
        contexte.getClass(),
      ]) ?? contexte.getClass().name.replace(/Controller$/, '');

    return suite.handle().pipe(
      tap((reponse) => {
        const utilisateur: UtilisateurConnecte | undefined = requete.utilisateur;
        const resultat = (reponse ?? {}) as Record<string, unknown>;

        void this.audit.enregistrer({
          action,
          entite,
          entiteId: (resultat.id as string) ?? requete.params?.id ?? null,
          utilisateurId: utilisateur?.id ?? null,
          siteId:
            requete.body?.siteId ?? requete.params?.siteId ?? (resultat.siteId as string) ?? null,
          valeursApres: reponse,
          adresseIP: requete.ip ?? null,
        });
      }),
    );
  }
}
