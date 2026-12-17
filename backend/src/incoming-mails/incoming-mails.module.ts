import { Module } from '@nestjs/common';
import { IncomingMailsController } from './incoming-mails.controller.js';
import { IncomingMailsService } from './incoming-mails.service.js';
import { NotificationsModule } from '../notifications/notifications.module.js';

@Module({
  imports: [NotificationsModule],
  controllers: [IncomingMailsController],
  providers: [IncomingMailsService],
  exports: [IncomingMailsService],
})
export class IncomingMailsModule {}
