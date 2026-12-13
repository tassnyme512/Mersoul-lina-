import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Toutes les routes commencent par /api (ex. : GET /api/health).
  app.setGlobalPrefix('api');

  // Autorise le frontend à appeler le backend depuis le navigateur.
  app.enableCors({ origin: process.env.FRONTEND_URL ?? 'http://localhost:3000' });

  await app.listen(process.env.BACKEND_PORT ?? 3001);
}
await bootstrap();
