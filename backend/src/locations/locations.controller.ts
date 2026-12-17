import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Role } from '../generated/prisma/enums.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthUser } from '../auth/types/auth-user.js';
import { AuditEntity } from '../audit/decorators/audit.decorators.js';
import { LocationsService } from './locations.service.js';
import { CreateLocationDto, ListLocationsDto, UpdateLocationDto } from './dto/location.dto.js';

/**
 * Front desk storage locations (ADM-01, REC-08).
 * Read: any signed-in user, limited to their sites. Write: super administrator.
 */
@AuditEntity('Location')
@Controller('locations')
export class LocationsController {
  constructor(private readonly locations: LocationsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() filters: ListLocationsDto) {
    return this.locations.list(user, filters);
  }

  @Get(':id')
  find(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.locations.find(user, id);
  }

  @Post()
  @Roles(Role.SUPER_ADMIN)
  create(@Body() data: CreateLocationDto) {
    return this.locations.create(data);
  }

  @Patch(':id')
  @Roles(Role.SUPER_ADMIN)
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateLocationDto,
  ) {
    return this.locations.update(user, id, data);
  }

  @Delete(':id')
  @Roles(Role.SUPER_ADMIN)
  deactivate(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.locations.deactivate(user, id);
  }
}
