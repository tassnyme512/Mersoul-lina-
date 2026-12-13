import { Module } from '@nestjs/common';
import { CourriersEntrantsController } from './courriers-entrants.controller.js';
import { CourriersEntrantsService } from './courriers-entrants.service.js';
import { NotificationsModule } from '../notifications/notifications.module.js';

@Module({
  imports: [NotificationsModule],
  controllers: [CourriersEntrantsController],
  providers: [CourriersEntrantsService],
  exports: [CourriersEntrantsService],
})
export class CourriersEntrantsModule {}
