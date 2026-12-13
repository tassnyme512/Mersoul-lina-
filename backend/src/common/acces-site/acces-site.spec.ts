import { filtreParSites, peutAccederAuSite } from './acces-site.js';
import type { UtilisateurConnecte } from '../../auth/types/utilisateur-connecte.js';

const manager: UtilisateurConnecte = {
  id: 'u1',
  email: 'manager.tunis@startupvillage.tn',
  nom: 'Khelifi',
  prenom: 'Nadia',
  role: 'MANAGER',
  siteIds: ['site-tunis'],
};

describe('Cloisonnement par site', () => {
  it('un manager accède à son site mais pas aux autres', () => {
    expect(peutAccederAuSite(manager, 'site-tunis')).toBe(true);
    expect(peutAccederAuSite(manager, 'site-charguia')).toBe(false);
  });

  it('filtreParSites limite les requêtes aux sites de l’utilisateur', () => {
    expect(filtreParSites(manager)).toEqual({ siteId: { in: ['site-tunis'] } });
  });

  it('filtreParSites ne filtre rien pour le super administrateur', () => {
    expect(filtreParSites({ ...manager, role: 'SUPER_ADMIN' })).toEqual({});
  });
});
