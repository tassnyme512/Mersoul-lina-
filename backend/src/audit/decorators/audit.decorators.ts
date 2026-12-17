import { SetMetadata } from '@nestjs/common';

export const CLE_AUDIT_ENTITE = 'audit:entite';
export const CLE_SANS_AUDIT = 'audit:ignorer';
export const CLE_AUDIT_ACTION = 'audit:action';

/**
 * Nom de l'entité inscrit dans le journal d'audit pour les routes d'un contrôleur.
 * Sans ce décorateur, le nom du contrôleur est utilisé (SocietesController → "Societes").
 *
 * @example
 * @AuditEntite('Societe')
 * @Controller('societes')
 */
export const AuditEntite = (entite: string) => SetMetadata(CLE_AUDIT_ENTITE, entite);

/**
 * Désactive l'enregistrement automatique pour une route
 * (quand le service enregistre lui-même une entrée plus précise, comme la connexion).
 */
export const SansAudit = () => SetMetadata(CLE_SANS_AUDIT, true);

/**
 * Nom de l'action inscrit dans le journal, quand la méthode HTTP ne suffit pas à la décrire.
 * Sans ce décorateur : POST → CREATION, PUT/PATCH → MODIFICATION, DELETE → SUPPRESSION.
 *
 * @example
 * @AuditAction('VALIDATION_RETOUR')
 * @Post('courriers/:id/valider-retour')
 */
export const AuditAction = (action: string) => SetMetadata(CLE_AUDIT_ACTION, action);
