import { Global, Module } from '@nestjs/common';
import { StorageService } from './storage.service.js';

/** Global: StorageService is available to every feature (photos, signatures…). */
@Global()
@Module({
  providers: [StorageService],
  exports: [StorageService],
})
export class StorageModule {}
