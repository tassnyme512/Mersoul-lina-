import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { Role } from '../generated/prisma/enums.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthUser } from '../auth/types/auth-user.js';
import { AuditAction, AuditEntity, SkipAudit } from '../audit/decorators/audit.decorators.js';
import { RemindersService } from './reminders.service.js';
import { SiteFilterDto, PostponeReturnDto } from './dto/reminder.dto.js';

/**
 * "Reminders and uncollected mail" screen (manager and super admin), on their sites.
 * The reminders themselves go out on their own every day (scheduled job).
 */
@AuditEntity('IncomingMail')
@Roles(Role.MANAGER, Role.SUPER_ADMIN)
@Controller('reminders')
export class RemindersController {
  constructor(private readonly reminders: RemindersService) {}

  /** GET /api/reminders/summary?siteId=: the 4 steps, the last run, the delays. */
  @Get('summary')
  summary(@CurrentUser() user: AuthUser, @Query() filter: SiteFilterDto) {
    return this.reminders.summary(user, filter.siteId);
  }

  /** GET /api/reminders/in-progress?siteId=: reminded mail, with its next step. */
  @Get('in-progress')
  inProgress(@CurrentUser() user: AuthUser, @Query() filter: SiteFilterDto) {
    return this.reminders.inProgress(user, filter.siteId);
  }

  /** GET /api/reminders/returns?siteId=: mail proposed for return (D+15). */
  @Get('returns')
  returns(@CurrentUser() user: AuthUser, @Query() filter: SiteFilterDto) {
    return this.reminders.returns(user, filter.siteId);
  }

  /** POST /api/reminders/run?siteId=: runs the job now (without waiting for 06:00). */
  @SkipAudit() // The service already writes one report per site to the log.
  @Post('run')
  @HttpCode(HttpStatus.OK)
  run(@CurrentUser() user: AuthUser, @Query() filter: SiteFilterDto) {
    return this.reminders.runNow(user, filter.siteId);
  }

  /** POST /api/reminders/mails/:id/remind: immediate reminder to the recipient. */
  @AuditAction('MANUAL_REMINDER')
  @Post('mails/:id/remind')
  @HttpCode(HttpStatus.OK)
  remind(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.reminders.remind(user, id);
  }

  /** POST /api/reminders/mails/:id/confirm-return: the mail is returned to the sender (REL-04). */
  @AuditAction('RETURN_VALIDATION')
  @Post('mails/:id/confirm-return')
  @HttpCode(HttpStatus.OK)
  confirmReturn(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.reminders.confirmReturn(user, id);
  }

  /** POST /api/reminders/mails/:id/postpone { days }: keep the mail a few more days. */
  @AuditAction('RETURN_POSTPONED')
  @Post('mails/:id/postpone')
  @HttpCode(HttpStatus.OK)
  postpone(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: PostponeReturnDto,
  ) {
    return this.reminders.postpone(user, id, data.days);
  }
}
