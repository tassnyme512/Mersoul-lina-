import type { Prisma } from '../generated/prisma/client.js';

/**
 * The "Startup Village" company of a site: the site team and its manager can receive mail too.
 * Created with the site; the manager can then edit its email or office like any other company.
 */
export function hostCompany(siteCode: string): Omit<Prisma.CompanyUncheckedCreateInput, 'siteId'> {
  return {
    companyName: 'Startup Village',
    taxId: `SV-${siteCode}`,
    email: 'contact@startupvillage.tn',
    officeNumber: 'Accueil',
    contractType: 'PRIVATE_OFFICE',
    isHost: true,
  };
}
