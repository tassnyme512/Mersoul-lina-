import { Controller, Get } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Public } from '../auth/decorators/public.decorator.js';

/** Route de vérification : le serveur répond-il, et la base de données est-elle joignable ? */
@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async check() {
    let database: 'ok' | 'erreur' = 'ok';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      database = 'erreur';
    }

    return {
      status: 'ok',
      service: 'mersoullina-api',
      database,
      timestamp: new Date().toISOString(),
    };
  }
}
