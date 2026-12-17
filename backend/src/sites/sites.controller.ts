import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { Role } from '../generated/prisma/enums.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthUser } from '../auth/types/auth-user.js';
import { AuditEntity } from '../audit/decorators/audit.decorators.js';
import { SitesService } from './sites.service.js';
import { CreateSiteDto, UpdateSiteDto, SiteSettingsDto } from './dto/site.dto.js';

/**
 * Sites and reminder delays (ADM-01, REL-05).
 * Read: any signed-in user, on their sites. Write: super administrator.
 * The parameter is called :siteId so that SiteGuard checks access automatically.
 */
@AuditEntity('Site')
@Controller('sites')
export class SitesController {
  constructor(private readonly sites: SitesService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.sites.list(user);
  }

  @Get(':siteId')
  find(@Param('siteId', ParseUUIDPipe) siteId: string) {
    return this.sites.find(siteId);
  }

  @Post()
  @Roles(Role.SUPER_ADMIN)
  create(@Body() data: CreateSiteDto) {
    return this.sites.create(data);
  }

  @Patch(':siteId')
  @Roles(Role.SUPER_ADMIN)
  update(@Param('siteId', ParseUUIDPipe) siteId: string, @Body() data: UpdateSiteDto) {
    return this.sites.update(siteId, data);
  }

  @Delete(':siteId')
  @Roles(Role.SUPER_ADMIN)
  remove(@Param('siteId', ParseUUIDPipe) siteId: string) {
    return this.sites.remove(siteId);
  }

  @Get(':siteId/settings')
  settings(@Param('siteId', ParseUUIDPipe) siteId: string) {
    return this.sites.settings(siteId);
  }

  @Put(':siteId/settings')
  @Roles(Role.SUPER_ADMIN)
  @AuditEntity('SiteSettings')
  updateSettings(@Param('siteId', ParseUUIDPipe) siteId: string, @Body() data: SiteSettingsDto) {
    return this.sites.updateSettings(siteId, data);
  }
}
