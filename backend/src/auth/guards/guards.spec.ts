import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard.js';
import { SiteGuard } from './site.guard.js';
import type { AuthUser } from '../types/auth-user.js';

const receptionistTunis: AuthUser = {
  id: 'u1',
  email: 'accueil.tunis@startupvillage.tn',
  lastName: 'Ayari',
  firstName: 'Rania',
  role: 'RECEPTIONIST',
  siteIds: ['site-tunis'],
};

const superAdmin: AuthUser = {
  ...receptionistTunis,
  id: 'u0',
  role: 'SUPER_ADMIN',
  siteIds: [],
};

function context(request: Record<string, unknown>): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => undefined,
    getClass: () => undefined,
  } as unknown as ExecutionContext;
}

function reflectorWithRoles(roles: string[] | undefined): Reflector {
  return { getAllAndOverride: vi.fn().mockReturnValue(roles) } as unknown as Reflector;
}

describe('RolesGuard', () => {
  it('lets a route without @Roles through', () => {
    const kept = new RolesGuard(reflectorWithRoles(undefined));
    expect(kept.canActivate(context({ user: receptionistTunis }))).toBe(true);
  });

  it('lets an allowed role through', () => {
    const kept = new RolesGuard(reflectorWithRoles(['RECEPTIONIST', 'MANAGER']));
    expect(kept.canActivate(context({ user: receptionistTunis }))).toBe(true);
  });

  it('blocks a role that is not allowed (403)', () => {
    const kept = new RolesGuard(reflectorWithRoles(['MANAGER', 'SUPER_ADMIN']));
    expect(() => kept.canActivate(context({ user: receptionistTunis }))).toThrow(
      ForbiddenException,
    );
  });
});

describe('SiteGuard', () => {
  const kept = new SiteGuard();

  it("lets a request on one of the user's sites through", () => {
    const request = { user: receptionistTunis, params: { siteId: 'site-tunis' } };
    expect(kept.canActivate(context(request))).toBe(true);
  });

  it('blocks a request on another site (403)', () => {
    const request = { user: receptionistTunis, query: { siteId: 'site-charguia' } };
    expect(() => kept.canActivate(context(request))).toThrow(ForbiddenException);
  });

  it('also blocks a siteId sent in the request body', () => {
    const request = { user: receptionistTunis, body: { siteId: 'site-charguia' } };
    expect(() => kept.canActivate(context(request))).toThrow(ForbiddenException);
  });

  it('lets the super administrator access every site', () => {
    const request = { user: superAdmin, params: { siteId: 'site-charguia' } };
    expect(kept.canActivate(context(request))).toBe(true);
  });
});
