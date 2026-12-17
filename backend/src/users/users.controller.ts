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
  Query,
} from '@nestjs/common';
import { Role } from '../generated/prisma/enums.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthUser } from '../auth/types/auth-user.js';
import { AuditAction, AuditEntity } from '../audit/decorators/audit.decorators.js';
import { UsersService } from './users.service.js';
import { ChangePasswordDto, CreateUserDto, ListUsersDto, UpdateUserDto } from './dto/user.dto.js';

/**
 * Staff accounts (ADM-01). Super administrator only.
 * The password never appears in the responses nor in the audit log.
 */
@AuditEntity('User')
@Roles(Role.SUPER_ADMIN)
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list(@Query() filters: ListUsersDto) {
    return this.users.list(filters);
  }

  @Get(':id')
  find(@Param('id', ParseUUIDPipe) id: string) {
    return this.users.find(id);
  }

  @Post()
  create(@Body() data: CreateUserDto) {
    return this.users.create(data);
  }

  @Patch(':id')
  update(
    @CurrentUser() author: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateUserDto,
  ) {
    return this.users.update(author, id, data);
  }

  /** POST /api/users/:id/invitation: sends the invitation email again. */
  @Post(':id/invitation')
  @AuditAction('INVITATION_SENT')
  resendInvitation(@Param('id', ParseUUIDPipe) id: string) {
    return this.users.resendInvitation(id);
  }

  @Put(':id/password')
  changePassword(@Param('id', ParseUUIDPipe) id: string, @Body() data: ChangePasswordDto) {
    return this.users.changePassword(id, data);
  }

  @Delete(':id')
  deactivate(@CurrentUser() author: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.users.deactivate(author, id);
  }
}
