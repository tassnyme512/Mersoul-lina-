import { Module } from '@nestjs/common';
import { RemindersModule } from '../reminders/reminders.module.js';
import { DashboardController } from './dashboard.controller.js';
import { DashboardService } from './dashboard.service.js';

/** Dashboard indicators (DASH). */
@Module({
  imports: [RemindersModule],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
