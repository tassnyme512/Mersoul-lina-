import { SetMetadata } from '@nestjs/common';

export const AUDIT_ENTITY_KEY = 'audit:entite';
export const SKIP_AUDIT_KEY = 'audit:ignorer';
export const AUDIT_ACTION_KEY = 'audit:action';

/**
 * Entity name written to the audit log for the routes of a controller.
 * Without this decorator, the controller name is used (CompaniesController → "Companies").
 *
 * @example
 * @AuditEntity('Company')
 * @Controller('companies')
 */
export const AuditEntity = (entity: string) => SetMetadata(AUDIT_ENTITY_KEY, entity);

/**
 * Disables automatic recording for a route
 * (when the service records a more precise entry itself, such as the login).
 */
export const SkipAudit = () => SetMetadata(SKIP_AUDIT_KEY, true);

/**
 * Action name written to the log, when the HTTP method is not enough to describe it.
 * Without this decorator: POST → CREATION, PUT/PATCH → UPDATE, DELETE → DELETION.
 *
 * @example
 * @AuditAction('RETURN_VALIDATION')
 * @Post('mails/:id/confirm-return')
 */
export const AuditAction = (action: string) => SetMetadata(AUDIT_ACTION_KEY, action);
