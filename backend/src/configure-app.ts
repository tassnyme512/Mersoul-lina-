import { INestApplication, ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';

/**
 * Shared application settings, used at startup (main.ts)
 * and in the end-to-end tests, so that they test exactly the same thing.
 */
export function configureApp(app: INestApplication) {
  // Every route starts with /api (e.g. GET /api/health).
  app.setGlobalPrefix('api');

  // JSON bodies up to 1 MB: a pickup signature is sent as a small image (base64 PNG).
  (app as NestExpressApplication).useBodyParser('json', { limit: '1mb' });

  // Allows the frontend to call the backend from the browser.
  app.enableCors({ origin: process.env.FRONTEND_URL ?? 'http://localhost:3000' });

  // Automatically validates incoming data against the DTO classes:
  // - whitelist: fields not declared in the DTO are removed;
  // - forbidNonWhitelisted: an unknown field returns a 400 error;
  // - transform: data is converted to the DTO types (e.g. "2" → 2).
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
}
