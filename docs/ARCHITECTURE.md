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
├── stockage/            enregistrement des photos (S3 : RustFS en local)
├── mail/                envoi des emails par SMTP (Mailpit en local)
├── notifications/       emails aux destinataires, nouvel essai automatique, historique
├── retraits/            remise au comptoir : QR code, identité, signature, preuve
├── relances/            tâche quotidienne : relances, alerte au manager, retours
├── tableau-de-bord/     indicateurs du tableau de bord et de la vue globale
├── sites/ societes/ membres/ utilisateurs/ emplacements/ transporteurs/
├── courriers-entrants/  réception, numérotation, photos, validation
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
- **Fichiers** : les photos sont envoyées en `multipart/form-data` (champ `photos`) et rangées dans le stockage S3 sous `courriers/<id>/<uuid>.<ext>`. Elles ne sont jamais publiques : on les lit par `GET /courriers/:id/photos/:photoId`, avec le jeton.
- **Validation** : chaque route qui reçoit des données a un DTO (`dto/`) avec des règles `class-validator`. Un champ inconnu est refusé (400).

## Cycle d'un courrier entrant (tâche 6)

1. `POST /courriers` (réceptionniste) : statut `RECU`, numéro `SITE-AAAAMMJJ-NNNN` (jour de Tunis, compteur remis à zéro chaque jour par site).
2. `POST /courriers/:id/photos` : 1 à 5 photos, seulement au statut `RECU`, jamais pour un document confidentiel.
3. `POST /courriers/:id/valider` : statut `NOTIFIE`, création du code de retrait (QR) et d'une notification `EN_ATTENTE` (l'envoi de l'email arrive à la tâche 7).

Un document confidentiel n'a ni photo ni description, et l'API ne les renvoie jamais.

## Emails et tâches planifiées (tâche 7)

- **Envoyer un email** : injecter `MailService` (disponible partout) et appeler `envoyer({ a, sujet, html, texte, piecesJointes })`. Les modèles d'emails sont dans `notifications/modeles-email.ts`.
- **Notifier un destinataire** : créer une ligne `Notification` (statut `EN_ATTENTE`), puis appeler `notifications.envoyerEnArrierePlan(id)`. Le résultat (`ENVOYE` ou `ECHEC` + message) est inscrit dans la ligne : c'est l'historique (NOT-03).
- **Nouvel essai** : toutes les minutes, `NotificationsService.reprendre()` renvoie les emails en échec (3 essais au plus), puis il faut cliquer sur « Renvoyer ».
- **Tâche planifiée** : ajouter `@Cron(...)` sur une méthode d'un service (`@nestjs/schedule`, déjà activé dans `app.module.ts`).
- **QR code** : il contient le `token` de `CodeRetrait` (32 octets aléatoires). L'écran de scan (tâche 8) lira ce texte.
- **Mot de passe oublié** : lien valable 30 minutes. Il est signé avec l'empreinte du mot de passe actuel : dès que le mot de passe change, le lien ne marche plus.

## Retrait d'un courrier (tâche 8)

1. **Trouver le courrier** : `GET /retraits/code/:code` (texte du QR code) ou `GET /retraits/numero/:numero`. Un QR code déjà utilisé renvoie 409 avec la date du retrait (RG-6).
2. **Remise** : `POST /retraits` avec les courriers (une seule société, une seule signature), la personne qui retire (`membreId`, ou `nomRetirant` pour un mandataire extérieur), la pièce (type + 4 derniers caractères) et la signature (PNG en data URL).
3. **En une transaction** : création du `Retrait` (heure du serveur, adresse IP, agent), courriers `RETIRE`, QR codes `utilise = true`, une notification `CONFIRMATION_RETRAIT` par courrier. La signature est rangée dans le stockage S3 (`retraits/<uuid>.png`).
4. Un `Retrait` ne peut ni être modifié ni supprimé : un déclencheur PostgreSQL le refuse (RG-7).

Règle RG-5 : un document confidentiel n'est remis qu'à son destinataire nommé (ou à un membre de la société s'il est adressé à toute la société), jamais à un mandataire extérieur.

## Relances automatiques (tâche 9)

- **Quand** : chaque jour à 06:00, heure de Tunis (`@Cron` dans `relances/relances.service.ts`). Le bouton « Lancer maintenant » de l'écran Relances fait la même chose tout de suite.
- **Quoi** (délais du site, `parametres_site`) : relance 1 à J+3 et relance 2 à J+7 (email au destinataire, avec le QR code), alerte à chaque manager du site à J+10, statut `A_RETOURNER` à J+15.
- **Jours calendaires à Tunis** (RG-3), à partir de la date de réception : `relances/calendrier.ts`.
- **Pas de doublon** : une étape déjà envoyée (notification du même type) n'est jamais renvoyée ; après plusieurs jours sans exécution, seule la relance la plus avancée part.
- **Le manager décide du retour** : « Valider le retour » (`RETOURNE`) ou « Garder N jours de plus » (`retourReporteAu`).
- **Traçabilité** (RG-2) : chaque exécution inscrit un bilan par site dans le journal d'audit (action `TACHE_RELANCES`).
- **Journal d'audit** : `@AuditAction('NOM')` sur une route donne un nom d'action précis (ex. `VALIDATION`, `VALIDATION_RETOUR`) au lieu de CREATION/MODIFICATION.

## Tableau de bord (tâche 10)

- **Une seule route** : `GET /tableau-de-bord?siteId=` (manager ou super admin). Sans `siteId` : tous les sites de l'utilisateur (la vue globale du super admin).
- **Calculé à la demande** dans `tableau-de-bord/tableau-de-bord.service.ts`, à partir des courriers et des retraits : pas de table de statistiques, les chiffres sont toujours à jour.
- **En attente** (DASH-02) : statuts `RECU`, `NOTIFIE`, `RELANCE`, `A_RETOURNER`, sans retrait ; « plus de 7 jours » en jours calendaires à Tunis.
- **Volume reçu** (DASH-01) : par jour (heure de Tunis) et par site, sur 30 jours.
- **Temps moyen de retrait** (DASH-03) : moyenne de « heure du retrait − heure de réception » sur les retraits des 30 derniers jours, comparée aux 30 jours d'avant.
- **Vue globale** : comparaison des sites (« Délais à surveiller » quand au moins un quart des courriers en attente ont plus de 7 jours), taux d'incident (incidents / courriers reçus sur 30 jours), comptes sans connexion depuis 30 jours (dernière action `CONNEXION` du journal d'audit).
- **Front** : `features/tableau-de-bord/` ; les graphiques sont dessinés à la main (`Graphiques.tsx`, SVG et CSS), avec une info-bulle au survol et les chiffres en tableau (« Voir les chiffres »).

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
│   ├── navigation/          barre de navigation, menus par rôle, bascule de site
│   ├── reception/           écran « Nouveau courrier » (5 étapes + récapitulatif)
│   ├── courriers/           liste des courriers et fiche d'un courrier
│   ├── notifications/       historique des emails envoyés
│   ├── retraits/            scan du QR code (caméra), remise au comptoir, signature, preuve
│   ├── relances/            écran « Relances et non-retrait » (manager)
│   └── tableau-de-bord/     tableau de bord (manager) et vue globale (super admin)
├── services/                appels au backend : api.ts + un fichier par fonctionnalité
├── shared/
│   ├── ui/                  composants de la charte : Panneau, Bouton, Champ, PastilleStatut…
│   ├── icones/              jeu d'icônes maison
│   ├── auth/                session : useAuth() (utilisateur connecté), useSite() (site choisi)
│   ├── constants/           listes du cahier des charges + libellés français
│   └── utils/               petites fonctions communes (export CSV)
└── styles/                  global.css + variables.css (couleurs de DESIGN.md)
```

Règles :
- Une page de `app/` affiche simplement le composant de `features/` correspondant.
- Une fonctionnalité n'importe jamais une autre fonctionnalité ; ce qui est commun va dans `shared/`.
- Les composants visuels viennent toujours de `@/shared/ui` ; les couleurs, de `variables.css`. Avant de créer un nouveau composant, vérifier le catalogue `/composants`.
- Les appels au backend passent toujours par `api()` de `services/api.ts`, qui ajoute le jeton et traduit les erreurs.
- Utilisateur connecté : `const { utilisateur } = useAuth()`. Site choisi dans la barre : `const { siteSelectionne } = useSite()`.
