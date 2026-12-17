import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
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
import { MailModule } from './mail/mail.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { RetraitsModule } from './retraits/retraits.module.js';
import { RelancesModule } from './relances/relances.module.js';
import { TableauDeBordModule } from './tableau-de-bord/tableau-de-bord.module.js';

@Module({
  imports: [
    // Lit le fichier .env à la racine du projet (ou les variables fournies par Docker).
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['../.env', '.env'] }),
    PrismaModule,
    AuditModule,
    AuthModule,
    StockageModule,
    MailModule,
    // Tâches planifiées (@Cron) : nouvel essai des emails, puis relances (tâche 9).
    ScheduleModule.forRoot(),

    // Une fonctionnalité = un dossier dans src/ = un module importé ici.
    HealthModule,
    SitesModule,
    SocietesModule,
    MembresModule,
    UtilisateursModule,
    EmplacementsModule,
    TransporteursModule,
    CourriersEntrantsModule,
    NotificationsModule,
    RetraitsModule,
    RelancesModule,
    TableauDeBordModule,
  ],
  providers: [
    // Traduit les erreurs de la base (doublon, élément introuvable…) en réponses HTTP claires.
    { provide: APP_FILTER, useClass: PrismaExceptionFilter },
  ],
})
export class AppModule {}
