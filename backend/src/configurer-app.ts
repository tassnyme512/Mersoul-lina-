import { INestApplication, ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';

/**
 * Réglages communs de l'application, utilisés au démarrage (main.ts)
 * et dans les tests de bout en bout, pour qu'ils testent exactement la même chose.
 */
export function configurerApp(app: INestApplication) {
  // Toutes les routes commencent par /api (ex. : GET /api/health).
  app.setGlobalPrefix('api');

  // Corps JSON jusqu'à 1 Mo : la signature d'un retrait est envoyée comme une petite image (PNG en base64).
  (app as NestExpressApplication).useBodyParser('json', { limit: '1mb' });

  // Autorise le frontend à appeler le backend depuis le navigateur.
  app.enableCors({ origin: process.env.FRONTEND_URL ?? 'http://localhost:3000' });

  // Valide automatiquement les données reçues à partir des classes DTO :
  // - whitelist : les champs non déclarés dans le DTO sont retirés ;
  // - forbidNonWhitelisted : un champ inconnu renvoie une erreur 400 ;
  // - transform : les données sont converties vers les types du DTO (ex. "2" → 2).
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
}
