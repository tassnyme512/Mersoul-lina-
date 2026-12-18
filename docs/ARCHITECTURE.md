# Architecture

The project is made of two separate applications, `backend` and `frontend`, a single `.env` at the root and a `docker-compose.yml` that starts everything.

**Main rule: one feature = one folder.**

The code, the database and this documentation are in English. The user interface (labels, messages, emails) stays in French.

## Backend (`backend/src/`)

```
src/
├── main.ts              starts the server
├── app.module.ts        lists every feature
├── common/              what is used everywhere (enums, site isolation…)
├── auth/                login, roles, security guards
├── audit/               audit log
├── prisma/              database access (PrismaService)
├── generated/           Prisma client, generated automatically (not versioned)
├── health/              health check route
├── storage/             photo and signature storage (S3: RustFS locally)
├── mail/                sending emails over SMTP (Mailpit locally)
├── notifications/       emails to recipients, automatic retry, history
├── pickups/             counter handover: QR code, identity, signature, proof
├── reminders/           daily job: reminders, manager alert, returns
├── dashboard/           dashboard and global view indicators
├── sites/ companies/ members/ users/ locations/ carriers/
├── incoming-mails/      reception, numbering, photos, validation
└── ...
```

Each feature folder always contains the same files:

| File | Role |
|---|---|
| `mails.module.ts` | Declares the feature |
| `mails.controller.ts` | The API routes (GET, POST…) |
| `mails.service.ts` | The business logic |
| `dto/` | The shape and validation of incoming data |
| `entities/` | The models: one class per table, with its fields and their types |
| `mails.service.spec.ts` | The tests |

## Security: rules for every new route

Three checks apply **automatically to every route**, in this order:

1. **Signed in?** Without a valid token: error 401. For a public route, add `@Public()`.
2. **Right role?** Only if the route has `@Roles(...)`. Otherwise: error 403.
3. **Right site?** If the request contains a `siteId` (path, query or body) that is not one of the user's sites: error 403.

To do in each feature:

| Need | How |
|---|---|
| Restrict a route to some roles | `@Roles(Role.MANAGER, Role.SUPER_ADMIN)` |
| Get the signed-in user | `@CurrentUser() user: AuthUser` |
| List only the data of the user's sites | `where: { ...filterBySites(user), ... }` |
| Check access to an object loaded by its id | `checkSiteAccess(user, object.siteId)` |
| Entity name in the audit log | `@AuditEntity('Company')` on the controller |
| Record the values **before** an update or deletion | `this.audit.rememberBefore(objectBefore)` in the service, before the change |
| Record a specific action outside an HTTP request | inject `AuditService` and call `save(...)` |

Every POST, PUT, PATCH or DELETE route that succeeds is **written automatically** to the audit log.

## API conventions

- **Paginated lists**: `?page=1&size=20` (100 at most). Response: `{ elements, total, page, size }`. Use `PaginationDto` and `toPrisma()` from `common/pagination`.
- **Delete = deactivate**: `DELETE` sets `active: false` on companies, members, users, locations and carriers. Their history is kept. Reactivation: `PATCH` with `{ "active": true }`. Lists only show active items, unless `?active=false`.
- **Database errors translated automatically** (`common/filters/prisma-exception.filter.ts`): duplicate value → 409, missing record → 404, deletion blocked by linked data → 409.
- **Files**: photos are sent as `multipart/form-data` (`photos` field) and stored in the S3 storage under `mails/<id>/<uuid>.<ext>`. They are never public: they are read through `GET /mails/:id/photos/:photoId`, with the token.
- **Validation**: every route that receives data has a DTO (`dto/`) with `class-validator` rules. An unknown field is rejected (400).

## Incoming mail lifecycle (task 6)

1. `POST /mails` (receptionist): status `RECEIVED`, number `SITE-YYYYMMDD-NNNN` (Tunis day, counter reset every day per site).
2. `POST /mails/:id/photos`: 1 to 5 photos, only in the `RECEIVED` status, never for a confidential document.
3. `POST /mails/:id/validate`: status `NOTIFIED`, creation of the pickup code (QR) and of a `PENDING` notification (the email is sent by task 7).

A confidential document has neither a photo nor a description, and the API never returns them.

## Emails and scheduled jobs (task 7)

- **Send an email**: inject `MailService` (available everywhere) and call `send({ to, subject, html, text, attachments })`. The email templates are in `notifications/email-templates.ts`.
- **Notify a recipient**: create a `Notification` row (status `PENDING`), then call `notifications.sendInBackground(id)`. The result (`SENT` or `FAILED` + message) is written to the row: this is the history (NOT-03).
- **Retry**: every minute, `NotificationsService.retry()` resends the failed emails (3 attempts at most); after that, someone has to click "Renvoyer".
- **Scheduled job**: add `@Cron(...)` on a service method (`@nestjs/schedule`, already enabled in `app.module.ts`).
- **QR code**: it holds the `token` of `PickupCode` (32 random bytes). The scan screen (task 8) reads this text.
- **Forgot password**: link valid for 30 minutes. It is signed with the hash of the current password: as soon as the password changes, the link stops working.

## Picking up a mail (task 8)

1. **Find the mail**: `GET /pickups/code/:code` (QR code text) or `GET /pickups/number/:number`. An already used QR code returns 409 with the pickup date (RG-6).
2. **Handover**: `POST /pickups` with the mails (one company, one signature), the person collecting (`memberId`, or `collectorName` for an outside proxy), the ID document (type + last 4 characters) and the signature (PNG data URL).
3. **In one transaction**: creation of the `Pickup` (server time, IP address, agent), mails `PICKED_UP`, QR codes `used = true`, one `PICKUP_CONFIRMATION` notification per mail. The signature is stored in the S3 storage (`pickups/<uuid>.png`).
4. A `Pickup` can be neither modified nor deleted: a PostgreSQL trigger refuses it (RG-7).

Rule RG-5: a confidential document is only handed over to its named recipient (or to a member of the company if it is addressed to the whole company), never to an outside proxy.

## Automatic reminders (task 9)

- **When**: every day at 06:00, Tunis time (`@Cron` in `reminders/reminders.service.ts`). The "Lancer maintenant" button of the Reminders screen does the same thing right away.
- **What** (site delays, `site_settings`): reminder 1 at D+3 and reminder 2 at D+7 (email to the recipient, with the QR code), alert to every manager of the site at D+10, status `TO_RETURN` at D+15.
- **Calendar days in Tunis** (RG-3), from the received date: `reminders/calendar.ts`.
- **No duplicates**: a step already sent (notification of the same type) is never sent again; after several days without a run, only the most advanced reminder goes out.
- **The manager decides on the return**: "Valider le retour" (`RETURNED`) or "Garder N jours de plus" (`returnPostponedUntil`).
- **Traceability** (RG-2): each run writes one report per site to the audit log (action `REMINDERS_RUN`).
- **Audit log**: `@AuditAction('NAME')` on a route gives a precise action name (e.g. `VALIDATION`, `RETURN_VALIDATION`) instead of CREATION/UPDATE.

## Dashboard (task 10)

- **A single route**: `GET /dashboard?siteId=` (manager or super admin). Without `siteId`: every site of the user (the super admin's global view).
- **Computed on demand** in `dashboard/dashboard.service.ts`, from the mails and pickups: no statistics table, the figures are always up to date.
- **Pending** (DASH-02): statuses `RECEIVED`, `NOTIFIED`, `REMINDED`, `TO_RETURN`, without a pickup; "more than 7 days" in calendar days in Tunis.
- **Volume received** (DASH-01): per day (Tunis time) and per site, over 30 days.
- **Average pickup time** (DASH-03): average of "pickup time − received time" over the pickups of the last 30 days, compared with the 30 days before.
- **Global view**: site comparison ("Délais à surveiller" when at least a quarter of the pending mail is older than 7 days), incident rate (incidents / mails received over 30 days), accounts with no login for 30 days (last `LOGIN` action in the audit log).
- **Frontend**: `features/dashboard/`; the charts are drawn by hand (`Charts.tsx`, SVG and CSS), with a tooltip on hover and the figures as a table ("Voir les chiffres").

## Administration screens (task 11)

- **Companies and members** (`/companies`, super admin): list with the number of members and of mail waiting (`memberCount`, `pendingCount` computed by `_count`), detail of the selected company, add or remove a member. "Nouvelle société" (`/companies/new`) sends the company and its first members in one `POST /companies` (`members` field): everything is saved together, or nothing.
- **Administration area** (`/administration/…`, super admin), with tabs:
  - *Équipe*: accounts, role, sites, last login (last `LOGIN` in the audit log), active switch. **Invitation**: `POST /users` without a password creates the account with an unknown random password and emails a link (valid 7 days, single use) to choose one, on the "New password" screen. `POST /users/:id/invitation` sends it again.
  - *Sites et délais*: the 4 reminder delays of each site (must be increasing) and the pickup hours shown in the emails. A new site gets the default delays, and every super admin is attached to it.
  - *Emplacements et transporteurs*: capacity of each location (cannot go below what is stored), carriers with their mails over 30 days (`GET /carriers?all=true`).
  - *Journal d'audit*: same screen as the manager's `/audit-log`.
- **Audit log screen**: read-only. `GET /audit?category=MAIL|PICKUP|CORRECTION|SETTINGS|LOGIN` filters by group of actions; each entry comes with its author and a readable label of the object (mail number, company name…), loaded with one query per kind of object. The "before → after" column only shows the fields that changed. CSV export: the 500 latest entries of the filter.
- **My account** (`/profile`, every role): change one's name (`PATCH /auth/me`), change one's password after typing the current one (`PUT /auth/me/password`, action `PASSWORD_CHANGED`), latest logins (`GET /auth/me/logins`). Role, email and sites stay with the super admin.
- **New shared components**: `Modal` (native `<dialog>`), `Switch`, `Stepper`, `Tag`, `Pagination`, table styles in `shared/ui/table.module.css`; date helper `formatWhen()` in `shared/utils/dates.ts` ("Aujourd'hui, 08:52").

## Home, outgoing mail and incidents (task 12)

- **Receptionist home** (`/home`): `GET /mails/today?siteId=` gives the day since midnight in Tunis (arrivals per type, handovers and average time, mail waiting and how many for more than 7 days, outgoing items to prepare, open incidents). The "À remettre" card groups `GET /pickups/to-hand-over` by recipient.
- **Outgoing mail** (`/outgoing`, module `outgoing-mails`): number `SITE-S-YYYYMMDD-NNNN` (same protection against duplicates as incoming mail), status `PREPARED` → `SENT` (`POST /:id/send`, tracking number) → `DELIVERED` (`POST /:id/deliver`). Two attachments (PDF or photo) in the S3 storage: scan of the document and proof of deposit (`POST /:id/files`, fields `scan` and `proof`; `GET /:id/files/scan|proof`). The storage paths never leave the server: the API returns `hasScan` / `hasDepositProof`. Recording is for the front desk and the super admin; every role can view.
- **Incidents** (`/incidents`, also `/administration/incidents`; module `incidents`): declared by every role on a mail of its sites, found by its number (`mailNumber`); optional photo (`POST /:id/photo`, never for a confidential document); short number `INC-0007` (`number` column, auto-increment). Only a manager or the super admin closes an incident (`POST /:id/resolve`, with what was done). `GET /incidents/summary` gives the 30-day incident rate.
- **Audit log**: new entities `Incident` and `OutgoingMail`, actions `INCIDENT_RESOLVED`, `FILES_ADDED`, `SENT`, `DELIVERED`; the "Courriers" filter also shows them.

## Database (`backend/prisma/`)

```
prisma/
├── schema.prisma        the tables, their fields and their relations
├── migrations/          the history of database changes (created by Prisma)
├── seed.ts              the test data
└── demo.ts              demo data (reminders, 30-day history)
```

Every database change goes through `schema.prisma`, then `npm run db:migrate -- --name <description>`.

## Frontend (`frontend/src/`)

```
src/
├── app/                     the pages (one URL = one folder), very short
│   ├── login/               /login (public)
│   ├── components/          /components: catalog of the design system components
│   └── (app)/               pages after login, under the navigation bar
│       ├── layout.tsx       checks the login and the role, shows the bar
│       └── mails/…          (the parentheses are not part of the URL)
├── features/                one feature = one folder
│   ├── auth/                login screen
│   ├── navigation/          navigation bar, menus per role, site switch
│   ├── reception/           "Nouveau courrier" screen (5 steps + summary)
│   ├── mails/               list of mails and mail detail
│   ├── notifications/       history of the emails sent
│   ├── pickups/             QR code scan (camera), counter handover, signature, proof
│   ├── reminders/           "Relances et non-retrait" screen (manager)
│   ├── dashboard/           dashboard (manager) and global view (super admin)
│   ├── companies/           companies and members, "Nouvelle société" (super admin)
│   ├── administration/      team, sites and delays, locations and carriers (super admin)
│   ├── audit/               audit log (manager and super admin)
│   ├── profile/             "Mon compte" (every role)
│   ├── home/                "Accueil" of the receptionist
│   ├── outgoing/            "Courrier sortant"
│   └── incidents/           incidents (declare, follow, close)
├── services/                backend calls: api.ts + one file per feature
├── shared/
│   ├── ui/                  design system components: Panel, Button, Field, StatusBadge…
│   ├── icons/               in-house icon set
│   ├── auth/                session: useAuth() (signed-in user), useSite() (selected site)
│   ├── constants/           lists from the specification + French labels
│   └── utils/               small shared functions (CSV export, dates)
└── styles/                  global.css + variables.css (colors from DESIGN.md)
```

Rules:
- A page in `app/` simply renders the matching component from `features/`.
- A feature never imports another feature; what is shared goes to `shared/`.
- Visual components always come from `@/shared/ui`; colors, from `variables.css`. Before creating a new component, check the `/components` catalog.
- Backend calls always go through `api()` in `services/api.ts`, which adds the token and translates the errors.
- Signed-in user: `const { user } = useAuth()`. Site selected in the bar: `const { selectedSite } = useSite()`.
- Texts shown to the users are written in French; everything else (names, comments) in English.
