import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { checkSiteAccess } from '../../common/site-access/site-access.js';
import type { AuthUser } from '../types/auth-user.js';

/**
 * 3rd check: does the user have access to the requested site?
 * If the request contains a siteId (in the path, the query or the body),
 * we check that it is one of the user's sites. Otherwise: error 403.
 *
 * For lists (without a siteId), the services filter with filterBySites().
 */
@Injectable()
export class SiteGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user: AuthUser | undefined = request.user;
    if (!user) {
      return true; // Public route: nothing to check.
    }

    const siteIds = [request.params?.siteId, request.query?.siteId, request.body?.siteId].filter(
      (value): value is string => typeof value === 'string' && value.length > 0,
    );
    for (const siteId of siteIds) {
      checkSiteAccess(user, siteId);
    }
    return true;
  }
}
