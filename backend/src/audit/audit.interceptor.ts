import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, tap } from 'rxjs';
import { AuditService, type AuditContext } from './audit.service.js';
import {
  AUDIT_ACTION_KEY,
  AUDIT_ENTITY_KEY,
  SKIP_AUDIT_KEY,
} from './decorators/audit.decorators.js';
import type { AuthUser } from '../auth/types/auth-user.js';

/** HTTP method → action name written to the log. */
const ACTIONS: Record<string, string> = {
  POST: 'CREATION',
  PUT: 'UPDATE',
  PATCH: 'UPDATE',
  DELETE: 'DELETION',
};

/**
 * Automatically records in the audit log every action that changes data
 * (POST, PUT, PATCH, DELETE), once it has succeeded. Plain reads (GET) are not logged.
 *
 * Recorded: the author, the action, the entity, its id, the site, the IP address,
 * the state after the action and, if the service remembered it (audit.rememberBefore), the state before.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly audit: AuditService,
    private readonly reflector: Reflector,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest();
    const action =
      this.reflector.getAllAndOverride<string>(AUDIT_ACTION_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? ACTIONS[request.method as string];
    const ignore = this.reflector.getAllAndOverride<boolean>(SKIP_AUDIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!action || ignore) {
      return next.handle();
    }

    const entity =
      this.reflector.getAllAndOverride<string>(AUDIT_ENTITY_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? context.getClass().name.replace(/Controller$/, '');

    const memory: AuditContext = {};

    // The request is handled "inside" this request's memory,
    // so the service can store the values from before the change there.
    return new Observable((subscribed) =>
      this.audit.context.run(memory, () =>
        next
          .handle()
          .pipe(
            tap((response) => {
              const user: AuthUser | undefined = request.user;
              const result = (response ?? {}) as Record<string, unknown>;
              const before = (memory.valuesBefore ?? {}) as Record<string, unknown>;

              void this.audit.save({
                action,
                entity,
                entityId: (result.id as string) ?? request.params?.id ?? null,
                userId: user?.id ?? null,
                // A deleted site no longer exists: the entry cannot point to it.
                siteId:
                  entity === 'Site' && action === 'DELETION'
                    ? null
                    : (request.params?.siteId ??
                      request.body?.siteId ??
                      (result.siteId as string) ??
                      (before.siteId as string) ??
                      null),
                valuesBefore: memory.valuesBefore,
                valuesAfter: response,
                ipAddress: request.ip ?? null,
              });
            }),
          )
          .subscribe(subscribed),
      ),
    );
  }
}
