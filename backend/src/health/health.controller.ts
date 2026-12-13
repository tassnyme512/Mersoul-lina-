import { Controller, Get } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

/** Route de vérification : le serveur répond-il, et la base de données est-elle joignable ? */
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
