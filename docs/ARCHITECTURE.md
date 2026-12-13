# Architecture

Le projet est composé de deux applications séparées, `backend` et `frontend`, d'un seul `.env` à la racine et d'un `docker-compose.yml` qui lance tout.

**Règle principale : une fonctionnalité = un dossier.**

## Backend (`backend/src/`)

```
src/
├── main.ts              démarre le serveur
├── app.module.ts        liste toutes les fonctionnalités
├── common/              ce qui sert partout (énumérations, cloisonnement par site…)
├── auth/                connexion, rôles, gardes de sécurité
├── audit/               journal d'audit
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

## Sécurité : règles pour chaque nouvelle route

Trois contrôles s'appliquent **automatiquement à toutes les routes**, dans cet ordre :

1. **Connecté ?** Sans jeton valide : erreur 401. Pour une route publique, ajouter `@Public()`.
2. **Bon rôle ?** Seulement si la route a `@Roles(...)`. Sinon : erreur 403.
3. **Bon site ?** Si la requête contient un `siteId` (adresse, paramètres ou corps) qui n'est pas un site de l'utilisateur : erreur 403.

À faire dans chaque fonctionnalité :

| Besoin | Comment |
|---|---|
| Limiter une route à certains rôles | `@Roles(Role.MANAGER, Role.SUPER_ADMIN)` |
| Connaître l'utilisateur connecté | `@UtilisateurCourant() utilisateur: UtilisateurConnecte` |
| Lister seulement les données des sites de l'utilisateur | `where: { ...filtreParSites(utilisateur), ... }` |
| Vérifier l'accès à un objet chargé par son id | `verifierAccesSite(utilisateur, objet.siteId)` |
| Nom de l'entité dans le journal d'audit | `@AuditEntite('Societe')` sur le contrôleur |
| Inscrire les valeurs **avant** une modification ou suppression | `this.audit.memoriserAvant(objetAvant)` dans le service, avant le changement |
| Enregistrer une action précise hors requête HTTP | injecter `AuditService` et appeler `enregistrer(...)` |

Toute route POST, PUT, PATCH ou DELETE qui réussit est **inscrite automatiquement** dans le journal d'audit.

## Conventions de l'API

- **Listes paginées** : `?page=1&taille=20` (100 au maximum). Réponse : `{ elements, total, page, taille }`. Utiliser `PaginationDto` et `versPrisma()` de `common/pagination`.
- **Supprimer = désactiver** : `DELETE` met `actif: false` sur les sociétés, membres, utilisateurs, emplacements et transporteurs. Leur historique est conservé. Réactivation : `PATCH` avec `{ "actif": true }`. Les listes n'affichent que les éléments actifs, sauf avec `?actif=false`.
- **Erreurs de la base traduites automatiquement** (`common/filters/prisma-exception.filter.ts`) : valeur en double → 409, élément introuvable → 404, suppression bloquée par des données liées → 409.
- **Validation** : chaque route qui reçoit des données a un DTO (`dto/`) avec des règles `class-validator`. Un champ inconnu est refusé (400).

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
├── app/                     les pages (une adresse = un dossier), très courtes
│   ├── connexion/           /connexion (publique)
│   ├── composants/          /composants : catalogue des composants de la charte
│   └── (app)/               pages après connexion, sous la barre de navigation
│       ├── layout.tsx       vérifie la connexion et le rôle, affiche la barre
│       └── courriers/…      (les parenthèses ne font pas partie de l'adresse)
├── features/                une fonctionnalité = un dossier
│   ├── auth/                écran de connexion
│   └── navigation/          barre de navigation, menus par rôle, bascule de site
├── services/                appels au backend : api.ts + un fichier par fonctionnalité
├── shared/
│   ├── ui/                  composants de la charte : Panneau, Bouton, Champ, PastilleStatut…
│   ├── icones/              jeu d'icônes maison
│   ├── auth/                session : useAuth() (utilisateur connecté), useSite() (site choisi)
│   └── constants/           listes du cahier des charges + libellés français
└── styles/                  global.css + variables.css (couleurs de DESIGN.md)
```

Règles :
- Une page de `app/` affiche simplement le composant de `features/` correspondant.
- Une fonctionnalité n'importe jamais une autre fonctionnalité ; ce qui est commun va dans `shared/`.
- Les composants visuels viennent toujours de `@/shared/ui` ; les couleurs, de `variables.css`. Avant de créer un nouveau composant, vérifier le catalogue `/composants`.
- Les appels au backend passent toujours par `api()` de `services/api.ts`, qui ajoute le jeton et traduit les erreurs.
- Utilisateur connecté : `const { utilisateur } = useAuth()`. Site choisi dans la barre : `const { siteSelectionne } = useSite()`.
