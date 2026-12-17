import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { PickupsController } from './pickups.controller.js';
import { PickupsService } from './pickups.service.js';

/** Counter pickup: QR code scan, identity, signature, confirmation. */
@Module({
  imports: [NotificationsModule],
  controllers: [PickupsController],
  providers: [PickupsService],
})
export class PickupsModule {}
