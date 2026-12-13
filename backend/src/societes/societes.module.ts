import { Module } from '@nestjs/common';
import { SocietesController } from './societes.controller.js';
import { SocietesService } from './societes.service.js';

@Module({
  controllers: [SocietesController],
  providers: [SocietesService],
  exports: [SocietesService],
})
export class SocietesModule {}
