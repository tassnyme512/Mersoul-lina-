import { Global, Module } from '@nestjs/common';
import { MailService } from './mail.service.js';

/** Global : MailService est disponible dans toutes les fonctionnalités (notifications, mot de passe…). */
@Global()
@Module({
  providers: [MailService],
  exports: [MailService],
})
export class MailModule {}
