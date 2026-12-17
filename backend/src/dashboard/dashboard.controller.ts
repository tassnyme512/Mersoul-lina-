import { Controller, Get, Query } from '@nestjs/common';
import { Role } from '../generated/prisma/enums.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthUser } from '../auth/types/auth-user.js';
import { SiteFilterDto } from '../reminders/dto/reminder.dto.js';
import { DashboardService } from './dashboard.service.js';

/** Dashboard (manager) and global view (super admin). */
@Roles(Role.MANAGER, Role.SUPER_ADMIN)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  /** GET /api/dashboard?siteId=: without siteId, every site of the user. */
  @Get()
  indicators(@CurrentUser() user: AuthUser, @Query() filter: SiteFilterDto) {
    return this.dashboard.indicators(user, filter.siteId);
  }
}
