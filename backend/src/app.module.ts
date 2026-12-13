import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module.js';
import { HealthModule } from './health/health.module.js';

@Module({
  imports: [
    // Lit le fichier .env à la racine du projet (ou les variables fournies par Docker).
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['../.env', '.env'] }),
    PrismaModule,

    // Une fonctionnalité = un dossier dans src/ = un module importé ici.
    HealthModule,
  ],
})
export class AppModule {}
