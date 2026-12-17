import { Controller, Get, Query } from '@nestjs/common';
import { Role } from '../generated/prisma/enums.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthUser } from '../auth/types/auth-user.js';
import { AuditService } from './audit.service.js';
import { ListAuditDto } from './dto/list-audit.dto.js';

/** Audit log viewing (managers and the super administrator only). */
@Controller('audit')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  /** GET /api/audit: the latest actions, newest first. */
  @Get()
  @Roles(Role.MANAGER, Role.SUPER_ADMIN)
  list(@CurrentUser() user: AuthUser, @Query() filters: ListAuditDto) {
    return this.audit.list(user, filters);
  }
}
