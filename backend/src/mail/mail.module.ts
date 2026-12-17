import { Global, Module } from '@nestjs/common';
import { MailService } from './mail.service.js';

/** Global: MailService is available to every feature (notifications, password…). */
@Global()
@Module({
  providers: [MailService],
  exports: [MailService],
})
export class MailModule {}
