import { SetMetadata } from '@nestjs/common';
import type { Role } from '../../generated/prisma/enums.js';

export const ROLES_KEY = 'roles';

/**
 * Restricts a route to some roles. Without this decorator, any signed-in user can use it.
 *
 * @example
 * @Roles(Role.MANAGER, Role.SUPER_ADMIN)
 * @Get('audit')
 */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
