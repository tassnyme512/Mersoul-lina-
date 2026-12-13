import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configurerApp } from './configurer-app.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configurerApp(app);
  await app.listen(process.env.BACKEND_PORT ?? 3001);
}
await bootstrap();
