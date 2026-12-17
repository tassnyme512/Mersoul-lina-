# Mersoul'lina

Mersoul'lina is a mail-room application for a shared workspace. It tracks every letter and parcel received for the hosted companies, from its arrival at the front desk to its pickup, signed by the recipient.

## The problem

A shared workspace hosts many companies across several sites, in private offices, open spaces or as a registered address (domiciliation). Every day, the front desk receives letters, parcels and registered mail for these companies. It has to know what has arrived, notify the right person, send reminders when nothing is collected, and prove who picked up what and when.

## What the application does

- **Reception**: the front desk records each incoming item (letter, parcel, registered mail, gift, confidential document), with its recipient company, its carrier, photos, its storage location, its priority and its confidentiality level.
- **Notification**: the recipient is notified by email, with a QR code used to collect the item.
- **Pickup**: at the counter, the front desk scans the code, checks the ID document (national ID card, passport, driving license, residence permit) and collects a signature. The pickup is recorded as proof.
- **Reminders**: an item that is not collected triggers automatic reminders, then an alert to the site manager. It can then be marked "to return".
- **Incidents**: a damaged, lost or misaddressed item is reported and tracked.
- **Outgoing mail**: items prepared for the companies are tracked until delivery.
- **Dashboard**: each site sees the volume received, the pending mail and the delays.
- **Traceability**: every important action is written to an audit log.

The lifecycle of an item is: received → notified → reminded → picked up, or to return → returned.

## Who uses it

| Role | What they do |
| --- | --- |
| Receptionist | Records arrivals and hands over mail, on their site |
| Manager | Supervises a site: companies, locations, delays, alerts |
| Super administrator | Manages every site, the users and the settings |

Each user only sees the sites they are assigned to.

The user interface is in French (the users' language); the code, the database and the documentation are in English.

## Tech stack

- **Backend**: NestJS API (TypeScript), PostgreSQL database through Prisma
- **Frontend**: Next.js (React, TypeScript)
- **Services**: S3-compatible file storage (RustFS) for photos and signatures, Mailpit to test emails
- Everything runs with Docker Compose

```
Mersoul-lina-/
├── backend/             NestJS API
├── frontend/            Next.js interface
├── docs/                architecture and roadmap
├── postman/             requests to test the API
├── docker-compose.yml   project services
└── DESIGN.md            design system
```

## Getting started

1. Copy the environment file: `cp .env.example .env`
2. Start the services: `docker compose up -d db storage mailpit`
3. Backend (in `backend/`): `npm install --legacy-peer-deps`, `npm run db:migrate`, `npm run db:seed`, then `npm run start:dev`
4. Frontend (in `frontend/`): `npm install`, then `npm run dev`, and open http://localhost:3000
5. Optional demo data (reminders, 30-day history): `npm run db:demo` in `backend/`

Test accounts (password `Mersoullina@2026`): `admin@startupvillage.tn`, `manager.tunis@startupvillage.tn`, `accueil.tunis@startupvillage.tn`.

## Testing the API

Import `postman/collections/Mersoullina.postman_collection.json` into Postman, then run **Auth / Login**: the token is saved automatically for the other requests.

Backend tests (in `backend/`): `npm test` (unit tests) and `npm run test:e2e` (end-to-end tests; the Docker database must be running with the test data).

## Project status

The project is under development. The structure and the database are in place, and features arrive step by step: see [docs/ROADMAP.md](docs/ROADMAP.md). The code organization is described in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
