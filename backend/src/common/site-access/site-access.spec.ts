import { filterBySites, canAccessSite } from './site-access.js';
import type { AuthUser } from '../../auth/types/auth-user.js';

const manager: AuthUser = {
  id: 'u1',
  email: 'manager.tunis@startupvillage.tn',
  lastName: 'Khelifi',
  firstName: 'Nadia',
  role: 'MANAGER',
  siteIds: ['site-tunis'],
};

describe('Site isolation', () => {
  it('a manager can access their site but not the others', () => {
    expect(canAccessSite(manager, 'site-tunis')).toBe(true);
    expect(canAccessSite(manager, 'site-charguia')).toBe(false);
  });

  it("filterBySites limits queries to the user's sites", () => {
    expect(filterBySites(manager)).toEqual({ siteId: { in: ['site-tunis'] } });
  });

  it('filterBySites filters nothing for the super administrator', () => {
    expect(filterBySites({ ...manager, role: 'SUPER_ADMIN' })).toEqual({});
  });
});
