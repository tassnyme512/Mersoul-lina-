import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { RetraitsController } from './retraits.controller.js';
import { RetraitsService } from './retraits.service.js';

/** Retrait au comptoir : scan du QR code, identité, signature, confirmation. */
@Module({
  imports: [NotificationsModule],
  controllers: [RetraitsController],
  providers: [RetraitsService],
})
export class RetraitsModule {}
