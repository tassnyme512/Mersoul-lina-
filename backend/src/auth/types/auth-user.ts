import type { Role } from '../../generated/prisma/enums.js';

/**
 * The user making the request, as known after the token has been checked.
 * Available in controllers with the @CurrentUser() decorator.
 */
export interface AuthUser {
  id: string;
  email: string;
  lastName: string;
  firstName: string;
  role: Role;
  /** Ids of the sites the user is assigned to. */
  siteIds: string[];
}

/** JWT payload. It only holds the id: everything else is reloaded from the database on every request. */
export interface TokenPayload {
  sub: string;
}
