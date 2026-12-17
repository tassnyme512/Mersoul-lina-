import { defineConfig } from 'prisma/config';

// Locally, the variables are in the .env at the project root.
// In Docker, they are already provided by docker-compose.
try {
  process.loadEnvFile('../.env');
} catch {
  // Pas de fichier .env : on utilise les variables déjà présentes.
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
