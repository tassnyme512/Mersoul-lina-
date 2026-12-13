import { defineConfig } from 'prisma/config';

// En local, les variables sont dans le .env à la racine du projet.
// Dans Docker, elles sont déjà fournies par docker-compose.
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
