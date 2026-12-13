import { Global, Module } from '@nestjs/common';
import { StockageService } from './stockage.service.js';

/** Global : StockageService est disponible dans toutes les fonctionnalités (photos, signatures…). */
@Global()
@Module({
  providers: [StockageService],
  exports: [StockageService],
})
export class StockageModule {}
