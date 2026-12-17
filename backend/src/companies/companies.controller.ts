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
import { CompaniesService } from './companies.service.js';
import { CreateCompanyDto, ListCompaniesDto, UpdateCompanyDto } from './dto/company.dto.js';

/**
 * Client companies (ADM-01).
 * Read: any signed-in user, limited to their sites. Write: super administrator.
 */
@AuditEntity('Company')
@Controller('companies')
export class CompaniesController {
  constructor(private readonly companies: CompaniesService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() filters: ListCompaniesDto) {
    return this.companies.list(user, filters);
  }

  @Get(':id')
  find(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.companies.find(user, id);
  }

  @Post()
  @Roles(Role.SUPER_ADMIN)
  create(@Body() data: CreateCompanyDto) {
    return this.companies.create(data);
  }

  @Patch(':id')
  @Roles(Role.SUPER_ADMIN)
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateCompanyDto,
  ) {
    return this.companies.update(user, id, data);
  }

  /** Deactivates the company (its history is kept). Reactivation: PATCH with { "active": true }. */
  @Delete(':id')
  @Roles(Role.SUPER_ADMIN)
  deactivate(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.companies.deactivate(user, id);
  }
}
