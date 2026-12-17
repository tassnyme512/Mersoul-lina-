import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, tap } from 'rxjs';
import { AuditService, type ContexteAudit } from './audit.service.js';
import {
  CLE_AUDIT_ACTION,
  CLE_AUDIT_ENTITE,
  CLE_SANS_AUDIT,
} from './decorators/audit.decorators.js';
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
 * Enregistré : l'auteur, l'action, l'entité, son identifiant, le site, l'adresse IP,
 * l'état après l'action et, si le service l'a mémorisé (audit.memoriserAvant), l'état avant.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly audit: AuditService,
    private readonly reflector: Reflector,
  ) {}

  intercept(contexte: ExecutionContext, suite: CallHandler): Observable<unknown> {
    const requete = contexte.switchToHttp().getRequest();
    const action =
      this.reflector.getAllAndOverride<string>(CLE_AUDIT_ACTION, [
        contexte.getHandler(),
        contexte.getClass(),
      ]) ?? ACTIONS[requete.method as string];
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

    const memoire: ContexteAudit = {};

    // Le traitement de la requête s'exécute « dans » la mémoire de cette requête,
    // pour que le service puisse y déposer les valeurs avant modification.
    return new Observable((abonne) =>
      this.audit.contexte.run(memoire, () =>
        suite
          .handle()
          .pipe(
            tap((reponse) => {
              const utilisateur: UtilisateurConnecte | undefined = requete.utilisateur;
              const resultat = (reponse ?? {}) as Record<string, unknown>;
              const avant = (memoire.valeursAvant ?? {}) as Record<string, unknown>;

              void this.audit.enregistrer({
                action,
                entite,
                entiteId: (resultat.id as string) ?? requete.params?.id ?? null,
                utilisateurId: utilisateur?.id ?? null,
                siteId:
                  requete.params?.siteId ??
                  requete.body?.siteId ??
                  (resultat.siteId as string) ??
                  (avant.siteId as string) ??
                  null,
                valeursAvant: memoire.valeursAvant,
                valeursApres: reponse,
                adresseIP: requete.ip ?? null,
              });
            }),
          )
          .subscribe(abonne),
      ),
    );
  }
}
