import { Module } from '@nestjs/common';
import { MembresController } from './membres.controller.js';
import { MembresService } from './membres.service.js';

@Module({
  controllers: [MembresController],
  providers: [MembresService],
  exports: [MembresService],
})
export class MembresModule {}
