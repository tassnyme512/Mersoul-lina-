import { Module } from '@nestjs/common';
import { TransporteursController } from './transporteurs.controller.js';
import { TransporteursService } from './transporteurs.service.js';

@Module({
  controllers: [TransporteursController],
  providers: [TransporteursService],
})
export class TransporteursModule {}
