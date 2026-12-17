import { ForbiddenException } from '@nestjs/common';
import { Role } from '../../generated/prisma/enums.js';
import type { AuthUser } from '../../auth/types/auth-user.js';

/**
 * Data isolation by site (specification §2 and acceptance criterion no. 4):
 * a user only sees the data of the sites they are assigned to.
 * The super administrator sees every site.
 */

/** Tells whether the user may access a site's data. */
export function canAccessSite(user: AuthUser, siteId: string): boolean {
  return user.role === Role.SUPER_ADMIN || user.siteIds.includes(siteId);
}

/** Throws a 403 error if the user has no access to the site. */
export function checkSiteAccess(user: AuthUser, siteId: string): void {
  if (!canAccessSite(user, siteId)) {
    throw new ForbiddenException("Vous n'avez pas accès aux données de ce site.");
  }
}

/**
 * Filter to add to any Prisma query on a table that has a siteId field.
 *
 * @example
 * this.prisma.incomingMail.findMany({ where: { ...filterBySites(user), status: 'RECEIVED' } })
 */
export function filterBySites(user: AuthUser): { siteId?: { in: string[] } } {
  if (user.role === Role.SUPER_ADMIN) {
    return {};
  }
  return { siteId: { in: user.siteIds } };
}
