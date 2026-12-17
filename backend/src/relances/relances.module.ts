import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { RelancesController } from './relances.controller.js';
import { RelancesService } from './relances.service.js';

/** Relances automatiques, alerte au manager et retours à l'expéditeur. */
@Module({
  imports: [NotificationsModule],
  controllers: [RelancesController],
  providers: [RelancesService],
  exports: [RelancesService],
})
export class RelancesModule {}
