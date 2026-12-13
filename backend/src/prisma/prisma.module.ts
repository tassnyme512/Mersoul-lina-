import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';

/** Global : PrismaService est disponible dans tous les modules sans les importer un par un. */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
