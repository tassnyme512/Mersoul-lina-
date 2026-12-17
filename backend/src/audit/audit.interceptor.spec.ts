import { AsyncLocalStorage } from 'node:async_hooks';
import { CallHandler, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { defer, lastValueFrom, of } from 'rxjs';
import { AuditInterceptor } from './audit.interceptor.js';

class CompaniesController {}

function prepare(
  method: string,
  metadata: Record<string, unknown> = {},
  processing?: (audit: { rememberBefore: (value: unknown) => void }) => unknown,
) {
  const auditContext = new AsyncLocalStorage<{ valuesBefore?: unknown }>();
  const audit = {
    save: vi.fn().mockResolvedValue(undefined),
    context: auditContext,
    rememberBefore: (value: unknown) => {
      const memory = auditContext.getStore();
      if (memory) memory.valuesBefore = value;
    },
  };
  const reflector = {
    getAllAndOverride: vi.fn((key: string) => metadata[key]),
  } as unknown as Reflector;
  const interceptor = new AuditInterceptor(audit as never, reflector);

  const request = {
    method: method,
    ip: '10.0.0.5',
    params: {},
    body: { siteId: 'site-tunis', companyName: 'Nouvelle SARL' },
    user: { id: 'u1' },
  };
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => undefined,
    getClass: () => CompaniesController,
  } as unknown as ExecutionContext;
  const next: CallHandler = {
    handle: () =>
      defer(() => {
        processing?.(audit);
        return of({ id: 'soc-1', siteId: 'site-tunis', password: 'ne-doit-pas-sortir' });
      }),
  };

  return { audit, interceptor, context, next };
}

describe('AuditInterceptor', () => {
  it('records a creation (POST) with author, entity, site and IP', async () => {
    const { audit, interceptor, context, next } = prepare('POST');
    await lastValueFrom(interceptor.intercept(context, next));

    expect(audit.save).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'CREATION',
        entity: 'Companies',
        entityId: 'soc-1',
        userId: 'u1',
        siteId: 'site-tunis',
        ipAddress: '10.0.0.5',
      }),
    );
  });

  it('uses the action name from @AuditAction() instead of the HTTP method', async () => {
    const { audit, interceptor, context, next } = prepare('POST', {
      'audit:action': 'RETURN_VALIDATION',
    });
    await lastValueFrom(interceptor.intercept(context, next));
    expect(audit.save).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'RETURN_VALIDATION' }),
    );
  });

  it('does not record reads (GET)', async () => {
    const { audit, interceptor, context, next } = prepare('GET');
    await lastValueFrom(interceptor.intercept(context, next));
    expect(audit.save).not.toHaveBeenCalled();
  });

  it('respects @SkipAudit()', async () => {
    const { audit, interceptor, context, next } = prepare('POST', { 'audit:ignorer': true });
    await lastValueFrom(interceptor.intercept(context, next));
    expect(audit.save).not.toHaveBeenCalled();
  });

  it('records the "before" values remembered by the service (update)', async () => {
    const { audit, interceptor, context, next } = prepare('PATCH', {}, (service) =>
      service.rememberBefore({ companyName: 'Ancien nom' }),
    );
    await lastValueFrom(interceptor.intercept(context, next));

    expect(audit.save).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'UPDATE',
        valuesBefore: { companyName: 'Ancien nom' },
      }),
    );
  });
});
