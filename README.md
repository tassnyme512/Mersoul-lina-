# Mersoul'lina

Mersoul'lina est une application de bureau d'ordre pour un espace de travail partagé. Elle suit chaque courrier et chaque colis reçu pour les sociétés hébergées, de son arrivée à l'accueil jusqu'à son retrait signé par le destinataire.

## Le problème

Un espace de travail partagé accueille de nombreuses sociétés sur plusieurs sites, en bureau privé, en open space ou en domiciliation. Chaque jour, l'accueil reçoit des lettres, des colis et des recommandés pour ces sociétés. Il faut savoir ce qui est arrivé, prévenir la bonne personne, relancer quand rien n'est récupéré, et prouver qui a retiré quoi et quand.

## Ce que fait l'application

- **Réception** : l'accueil enregistre chaque courrier entrant (lettre, colis, recommandé, cadeau, document confidentiel), avec sa société destinataire, son transporteur, des photos, son emplacement de rangement, sa priorité et son niveau de confidentialité.
- **Notification** : le destinataire est prévenu par email, avec un QR code qui servira à retirer son courrier.
- **Retrait** : au comptoir, l'accueil scanne le code, vérifie la pièce d'identité (CIN, passeport, permis, carte de séjour) et recueille une signature. Le retrait est enregistré comme preuve.
- **Relances** : un courrier qui n'est pas récupéré déclenche des rappels automatiques, puis une alerte au manager du site. Il peut ensuite être marqué « à retourner ».
- **Incidents** : un courrier endommagé, perdu ou mal adressé est signalé et suivi.
- **Courrier sortant** : les envois préparés pour les sociétés sont suivis jusqu'à leur livraison.
- **Tableau de bord** : chaque site voit le volume reçu, les courriers en attente et les retards.
- **Traçabilité** : chaque action importante est inscrite dans un journal d'audit.

Le cycle de vie d'un courrier est le suivant : reçu → notifié → relancé → retiré, ou à retourner → retourné.

## Qui l'utilise

| Rôle | Ce qu'il fait |
| --- | --- |
| Réceptionniste | Enregistre les arrivées et remet les courriers, sur son site |
| Manager | Supervise un site : sociétés, emplacements, retards, alertes |
| Super administrateur | Gère tous les sites, les utilisateurs et les paramètres |

Chaque utilisateur ne voit que les sites auxquels il est rattaché.

## Technique

- **Backend** : API NestJS (TypeScript), base PostgreSQL via Prisma
- **Frontend** : Next.js (React, TypeScript)
- **Services** : stockage de fichiers compatible S3 (RustFS) pour les photos et signatures, Mailpit pour tester les emails
- Le tout s'exécute avec Docker Compose

```
Mersoul-lina-/
├── backend/             API NestJS
├── frontend/            interface Next.js
├── docs/                architecture et feuille de route
├── postman/             requêtes pour tester l'API
├── docker-compose.yml   services du projet
└── DESIGN.md            charte graphique
```

## Tester l'API

Importer `postman/collections/Mersoullina.postman_collection.json` dans Postman, puis lancer **Auth / Connexion** : le jeton est enregistré automatiquement pour les autres requêtes.

Tests du backend (dans `backend/`) : `npm test` (tests unitaires) et `npm run test:e2e` (tests de bout en bout ; la base Docker doit tourner avec les données de test).

## État du projet

Le projet est en cours de développement. La structure et la base de données sont en place, les fonctionnalités arrivent étape par étape : voir [docs/ROADMAP.md](docs/ROADMAP.md). L'organisation du code est décrite dans [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
