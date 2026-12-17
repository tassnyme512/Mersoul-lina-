import { AsyncLocalStorage } from 'node:async_hooks';
import { CallHandler, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { defer, lastValueFrom, of } from 'rxjs';
import { AuditInterceptor } from './audit.interceptor.js';

class SocietesController {}

function preparer(
  methode: string,
  metadonnees: Record<string, unknown> = {},
  traitement?: (audit: { memoriserAvant: (valeur: unknown) => void }) => unknown,
) {
  const contexteAudit = new AsyncLocalStorage<{ valeursAvant?: unknown }>();
  const audit = {
    enregistrer: vi.fn().mockResolvedValue(undefined),
    contexte: contexteAudit,
    memoriserAvant: (valeur: unknown) => {
      const memoire = contexteAudit.getStore();
      if (memoire) memoire.valeursAvant = valeur;
    },
  };
  const reflector = {
    getAllAndOverride: vi.fn((cle: string) => metadonnees[cle]),
  } as unknown as Reflector;
  const intercepteur = new AuditInterceptor(audit as never, reflector);

  const requete = {
    method: methode,
    ip: '10.0.0.5',
    params: {},
    body: { siteId: 'site-tunis', raisonSociale: 'Nouvelle SARL' },
    utilisateur: { id: 'u1' },
  };
  const contexte = {
    switchToHttp: () => ({ getRequest: () => requete }),
    getHandler: () => undefined,
    getClass: () => SocietesController,
  } as unknown as ExecutionContext;
  const suite: CallHandler = {
    handle: () =>
      defer(() => {
        traitement?.(audit);
        return of({ id: 'soc-1', siteId: 'site-tunis', motDePasse: 'ne-doit-pas-sortir' });
      }),
  };

  return { audit, intercepteur, contexte, suite };
}

describe('AuditInterceptor', () => {
  it('enregistre une création (POST) avec auteur, entité, site et IP', async () => {
    const { audit, intercepteur, contexte, suite } = preparer('POST');
    await lastValueFrom(intercepteur.intercept(contexte, suite));

    expect(audit.enregistrer).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'CREATION',
        entite: 'Societes',
        entiteId: 'soc-1',
        utilisateurId: 'u1',
        siteId: 'site-tunis',
        adresseIP: '10.0.0.5',
      }),
    );
  });

  it('utilise le nom d’action de @AuditAction() à la place de la méthode HTTP', async () => {
    const { audit, intercepteur, contexte, suite } = preparer('POST', {
      'audit:action': 'VALIDATION_RETOUR',
    });
    await lastValueFrom(intercepteur.intercept(contexte, suite));
    expect(audit.enregistrer).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'VALIDATION_RETOUR' }),
    );
  });

  it('n’enregistre pas les lectures (GET)', async () => {
    const { audit, intercepteur, contexte, suite } = preparer('GET');
    await lastValueFrom(intercepteur.intercept(contexte, suite));
    expect(audit.enregistrer).not.toHaveBeenCalled();
  });

  it('respecte @SansAudit()', async () => {
    const { audit, intercepteur, contexte, suite } = preparer('POST', { 'audit:ignorer': true });
    await lastValueFrom(intercepteur.intercept(contexte, suite));
    expect(audit.enregistrer).not.toHaveBeenCalled();
  });

  it('inscrit les valeurs avant mémorisées par le service (modification)', async () => {
    const { audit, intercepteur, contexte, suite } = preparer('PATCH', {}, (service) =>
      service.memoriserAvant({ raisonSociale: 'Ancien nom' }),
    );
    await lastValueFrom(intercepteur.intercept(contexte, suite));

    expect(audit.enregistrer).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'MODIFICATION',
        valeursAvant: { raisonSociale: 'Ancien nom' },
      }),
    );
  });
});
