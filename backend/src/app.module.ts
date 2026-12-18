import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { APP_FILTER } from '@nestjs/core';
import { PrismaModule } from './prisma/prisma.module.js';
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter.js';
import { AuditModule } from './audit/audit.module.js';
import { AuthModule } from './auth/auth.module.js';
import { HealthModule } from './health/health.module.js';
import { SitesModule } from './sites/sites.module.js';
import { CompaniesModule } from './companies/companies.module.js';
import { MembersModule } from './members/members.module.js';
import { UsersModule } from './users/users.module.js';
import { LocationsModule } from './locations/locations.module.js';
import { CarriersModule } from './carriers/carriers.module.js';
import { StorageModule } from './storage/storage.module.js';
import { IncomingMailsModule } from './incoming-mails/incoming-mails.module.js';
import { MailModule } from './mail/mail.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { PickupsModule } from './pickups/pickups.module.js';
import { RemindersModule } from './reminders/reminders.module.js';
import { DashboardModule } from './dashboard/dashboard.module.js';
import { IncidentsModule } from './incidents/incidents.module.js';
import { OutgoingMailsModule } from './outgoing-mails/outgoing-mails.module.js';

@Module({
  imports: [
    // Reads the .env file at the project root (or the variables provided by Docker).
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['../.env', '.env'] }),
    PrismaModule,
    AuditModule,
    AuthModule,
    StorageModule,
    MailModule,
    // Scheduled jobs (@Cron): email retries, then reminders (task 9).
    ScheduleModule.forRoot(),

    // One feature = one folder in src/ = one module imported here.
    HealthModule,
    SitesModule,
    CompaniesModule,
    MembersModule,
    UsersModule,
    LocationsModule,
    CarriersModule,
    IncomingMailsModule,
    NotificationsModule,
    PickupsModule,
    RemindersModule,
    DashboardModule,
    IncidentsModule,
    OutgoingMailsModule,
  ],
  providers: [
    // Turns database errors (duplicate, missing record…) into clear HTTP responses.
    { provide: APP_FILTER, useClass: PrismaExceptionFilter },
  ],
})
export class AppModule {}
