import { Module } from '@nestjs/common';
import { OutgoingMailsController } from './outgoing-mails.controller.js';
import { OutgoingMailsService } from './outgoing-mails.service.js';

/** Outgoing mail (SOR-01 to SOR-03). */
@Module({
  controllers: [OutgoingMailsController],
  providers: [OutgoingMailsService],
})
export class OutgoingMailsModule {}
