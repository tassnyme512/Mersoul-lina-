import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';
import { PrismaModule } from './prisma/prisma.module.js';
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter.js';
import { AuditModule } from './audit/audit.module.js';
import { AuthModule } from './auth/auth.module.js';
import { HealthModule } from './health/health.module.js';
import { SitesModule } from './sites/sites.module.js';
import { SocietesModule } from './societes/societes.module.js';
import { MembresModule } from './membres/membres.module.js';
import { UtilisateursModule } from './utilisateurs/utilisateurs.module.js';
import { EmplacementsModule } from './emplacements/emplacements.module.js';
import { TransporteursModule } from './transporteurs/transporteurs.module.js';
import { StockageModule } from './stockage/stockage.module.js';
import { CourriersEntrantsModule } from './courriers-entrants/courriers-entrants.module.js';

@Module({
  imports: [
    // Lit le fichier .env à la racine du projet (ou les variables fournies par Docker).
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['../.env', '.env'] }),
    PrismaModule,
    AuditModule,
    AuthModule,
    StockageModule,

    // Une fonctionnalité = un dossier dans src/ = un module importé ici.
    HealthModule,
    SitesModule,
    SocietesModule,
    MembresModule,
    UtilisateursModule,
    EmplacementsModule,
    TransporteursModule,
    CourriersEntrantsModule,
  ],
  providers: [
    // Traduit les erreurs de la base (doublon, élément introuvable…) en réponses HTTP claires.
    { provide: APP_FILTER, useClass: PrismaExceptionFilter },
  ],
})
export class AppModule {}
