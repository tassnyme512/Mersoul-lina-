# Architecture

Le projet est composé de deux applications séparées, `backend` et `frontend`, d'un seul `.env` à la racine et d'un `docker-compose.yml` qui lance tout.

**Règle principale : une fonctionnalité = un dossier.**

## Backend (`backend/src/`)

```
src/
├── main.ts              démarre le serveur
├── app.module.ts        liste toutes les fonctionnalités
├── common/              ce qui sert partout (énumérations, guards…)
├── prisma/              accès à la base de données (PrismaService)
├── generated/           client Prisma généré automatiquement (non versionné)
├── health/              route de test
├── auth/                (à venir) connexion
├── sites/               (à venir)
├── courriers/           (à venir)
└── ...
```

Chaque dossier de fonctionnalité contient toujours les mêmes fichiers :

| Fichier | Rôle |
|---|---|
| `courriers.module.ts` | Déclare la fonctionnalité |
| `courriers.controller.ts` | Les routes de l'API (GET, POST…) |
| `courriers.service.ts` | La logique métier |
| `dto/` | La forme et la validation des données reçues |
| `entities/` | Les modèles : une classe par table, avec ses champs et leurs types |
| `courriers.service.spec.ts` | Les tests |

## Base de données (`backend/prisma/`)

```
prisma/
├── schema.prisma        les tables, leurs champs et leurs liens
├── migrations/          l'historique des changements de la base (créé par Prisma)
└── seed.ts              les données de test
```

Toute modification de la base passe par `schema.prisma`, puis `npm run db:migrate -- --name <description>`.

## Frontend (`frontend/src/`)

```
src/
├── app/                 les pages (une adresse = un dossier)
├── features/            une fonctionnalité = un dossier
│   └── courriers/
│       ├── components/  petits composants de la fonctionnalité
│       ├── sections/    blocs de la page
│       └── Courriers.tsx
├── services/            appels au backend (api.ts + un fichier par fonctionnalité)
├── shared/              composants et constantes communs
├── styles/              global.css + variables.css (couleurs de DESIGN.md)
└── assets/              icônes et images
```

Chaque page de `app/` affiche simplement le composant de `features/` correspondant.
