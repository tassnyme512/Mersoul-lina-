import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard.js';
import { SiteGuard } from './site.guard.js';
import type { UtilisateurConnecte } from '../types/utilisateur-connecte.js';

const receptionnisteTunis: UtilisateurConnecte = {
  id: 'u1',
  email: 'accueil.tunis@startupvillage.tn',
  nom: 'Ayari',
  prenom: 'Rania',
  role: 'RECEPTIONNISTE',
  siteIds: ['site-tunis'],
};

const superAdmin: UtilisateurConnecte = {
  ...receptionnisteTunis,
  id: 'u0',
  role: 'SUPER_ADMIN',
  siteIds: [],
};

function contexte(requete: Record<string, unknown>): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => requete }),
    getHandler: () => undefined,
    getClass: () => undefined,
  } as unknown as ExecutionContext;
}

function reflecteurAvecRoles(roles: string[] | undefined): Reflector {
  return { getAllAndOverride: vi.fn().mockReturnValue(roles) } as unknown as Reflector;
}

describe('RolesGuard', () => {
  it('laisse passer une route sans @Roles', () => {
    const garde = new RolesGuard(reflecteurAvecRoles(undefined));
    expect(garde.canActivate(contexte({ utilisateur: receptionnisteTunis }))).toBe(true);
  });

  it('laisse passer un rôle autorisé', () => {
    const garde = new RolesGuard(reflecteurAvecRoles(['RECEPTIONNISTE', 'MANAGER']));
    expect(garde.canActivate(contexte({ utilisateur: receptionnisteTunis }))).toBe(true);
  });

  it('bloque un rôle non autorisé (403)', () => {
    const garde = new RolesGuard(reflecteurAvecRoles(['MANAGER', 'SUPER_ADMIN']));
    expect(() => garde.canActivate(contexte({ utilisateur: receptionnisteTunis }))).toThrow(
      ForbiddenException,
    );
  });
});

describe('SiteGuard', () => {
  const garde = new SiteGuard();

  it('laisse passer une requête sur un site de l’utilisateur', () => {
    const requete = { utilisateur: receptionnisteTunis, params: { siteId: 'site-tunis' } };
    expect(garde.canActivate(contexte(requete))).toBe(true);
  });

  it('bloque une requête sur un autre site (403)', () => {
    const requete = { utilisateur: receptionnisteTunis, query: { siteId: 'site-charguia' } };
    expect(() => garde.canActivate(contexte(requete))).toThrow(ForbiddenException);
  });

  it('bloque aussi un siteId envoyé dans le corps de la requête', () => {
    const requete = { utilisateur: receptionnisteTunis, body: { siteId: 'site-charguia' } };
    expect(() => garde.canActivate(contexte(requete))).toThrow(ForbiddenException);
  });

  it('laisse le super administrateur accéder à tous les sites', () => {
    const requete = { utilisateur: superAdmin, params: { siteId: 'site-charguia' } };
    expect(garde.canActivate(contexte(requete))).toBe(true);
  });
});
