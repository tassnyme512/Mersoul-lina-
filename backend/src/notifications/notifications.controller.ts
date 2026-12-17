import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthUser } from '../auth/types/auth-user.js';
import { AuditAction, AuditEntity } from '../audit/decorators/audit.decorators.js';
import { NotificationsService } from './notifications.service.js';
import { NotificationCountersDto, ListNotificationsDto } from './dto/notification.dto.js';

/**
 * Notification history (NOT-03).
 * Every signed-in role can use it, for the mail of their sites only.
 */
@AuditEntity('Notification')
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  /** GET /api/notifications?siteId=&statut=ECHEC&courrierId=&page=1 */
  @Get()
  list(@CurrentUser() user: AuthUser, @Query() filters: ListNotificationsDto) {
    return this.notifications.list(user, filters);
  }

  /** GET /api/notifications/counters?siteId= → { failures, pending } (bell badge). */
  @Get('counters')
  counters(@CurrentUser() user: AuthUser, @Query() filters: NotificationCountersDto) {
    return this.notifications.counters(user, filters);
  }

  /** POST /api/notifications/:id/resend: immediate new send, with a new series of 3 attempts. */
  @AuditAction('RESEND')
  @Post(':id/resend')
  @HttpCode(HttpStatus.OK)
  resend(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.notifications.resend(user, id);
  }
}
