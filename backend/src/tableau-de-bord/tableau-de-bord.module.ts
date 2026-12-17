import { Module } from '@nestjs/common';
import { RelancesModule } from '../relances/relances.module.js';
import { TableauDeBordController } from './tableau-de-bord.controller.js';
import { TableauDeBordService } from './tableau-de-bord.service.js';

/** Indicateurs du tableau de bord (DASH). */
@Module({
  imports: [RelancesModule],
  controllers: [TableauDeBordController],
  providers: [TableauDeBordService],
})
export class TableauDeBordModule {}
