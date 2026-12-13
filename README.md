# Mersoul'lina

Application de gestion de bureau d'ordre (courriers, colis, retraits signés) pour Startup Village.

```
Mersoul-lina-/
├── backend/             API NestJS (port 3001)
├── frontend/            Interface Next.js (port 3000)
├── postman/             requêtes pour tester l'API
├── docs/                architecture du projet
├── docker-compose.yml   lance tout le projet
├── .env.example         modèle des variables d'environnement
└── DESIGN.md            charte graphique
```

## Lancer le projet avec Docker

```bash
copy .env.example .env
docker compose up --build
```

| Adresse                          | Service                  |
| -------------------------------- | ------------------------ |
| http://localhost:3000            | Interface web            |
| http://localhost:3001/api/health | API (test)               |
| http://localhost:8025            | Mailpit (emails de test) |
| http://localhost:9001            | Console RustFS (fichiers) |

Arrêter : `Ctrl + C`, puis `docker compose down`.

## Lancer sans Docker (pour développer plus vite)

Garder seulement les services dans Docker : `docker compose up db storage mailpit`

```bash
cd backend && npm install --legacy-peer-deps && npm run start:dev     # terminal 1
cd frontend && npm install && npm run dev          # terminal 2
```

## Base de données

Commandes à lancer dans `backend/` :

| Commande | Rôle |
|---|---|
| `npm run db:migrate` | Applique les migrations (crée ou met à jour les tables) |
| `npm run db:seed` | Ajoute les données de test |
| `npm run db:studio` | Ouvre une interface web pour voir le contenu des tables |
| `npm run db:reset` | Vide la base et réapplique toutes les migrations |

Comptes de test (mot de passe `Mersoullina@2026`) : `admin@startupvillage.tn`, `manager.tunis@startupvillage.tn`, `accueil.tunis@startupvillage.tn`, `manager.charguia@startupvillage.tn`, `accueil.charguia@startupvillage.tn`.
