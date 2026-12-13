import { SetMetadata } from '@nestjs/common';
import type { Role } from '../../generated/prisma/enums.js';

export const CLE_ROLES = 'roles';

/**
 * Limite une route à certains rôles. Sans ce décorateur, tout utilisateur connecté y a accès.
 *
 * @example
 * @Roles(Role.MANAGER, Role.SUPER_ADMIN)
 * @Get('audit')
 */
export const Roles = (...roles: Role[]) => SetMetadata(CLE_ROLES, roles);
