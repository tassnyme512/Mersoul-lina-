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
import { MembersService } from './members.service.js';
import { CreateMemberDto, ListMembersDto, UpdateMemberDto } from './dto/member.dto.js';

/**
 * Company members, recipients of mail (ADM-01).
 * Read: any signed-in user, limited to their sites. Write: super administrator.
 */
@AuditEntity('Member')
@Controller('members')
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() filters: ListMembersDto) {
    return this.members.list(user, filters);
  }

  @Get(':id')
  find(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.members.find(user, id);
  }

  @Post()
  @Roles(Role.SUPER_ADMIN)
  create(@CurrentUser() user: AuthUser, @Body() data: CreateMemberDto) {
    return this.members.create(user, data);
  }

  @Patch(':id')
  @Roles(Role.SUPER_ADMIN)
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateMemberDto,
  ) {
    return this.members.update(user, id, data);
  }

  @Delete(':id')
  @Roles(Role.SUPER_ADMIN)
  deactivate(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.members.deactivate(user, id);
  }
}
