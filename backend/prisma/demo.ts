/**
 * Données de démonstration : des courriers à toutes les étapes des relances.
 * Lancer : npm run db:demo   (après npm run db:seed)
 *
 * - Les courriers de démonstration ont un numéro qui finit par 9xxx (ex. TUN-20261211-9003).
 * - Relancer le script remplace les courriers de démonstration non retirés par des neufs,
 *   avec des dates recalculées à partir d'aujourd'hui.
 * - À utiliser en développement seulement.
 */
import { randomBytes } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  PrismaClient,
  type StatutCourrier,
  type TypeCourrier,
  type TypeNotification,
} from '../src/generated/prisma/client.js';

try {
  process.loadEnvFile('../.env');
} catch {
  // Variables déjà fournies par l'environnement (Docker).
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const JOUR = 24 * 60 * 60 * 1000;

interface CourrierDemo {
  site: 'TUN' | 'CHA';
  /** Email du membre destinataire, ou null pour « toute la société » (societe obligatoire alors). */
  membre: string | null;
  societe?: string;
  type: TypeCourrier;
  emplacement: string;
  transporteur?: string;
  numeroTracking?: string;
  /** Âge en jours (date de réception = aujourd'hui moins ce nombre de jours). */
  jours: number;
  statut: StatutCourrier;
  /** Notifications déjà envoyées : type et il y a combien de jours. */
  envois: { type: TypeNotification; ilYa: number }[];
  /** Ce que ce courrier montre à l'écran Relances. */
  role: string;
}

const COURRIERS: CourrierDemo[] = [
  // ── Tunis ──
  {
    site: 'TUN',
    membre: 'youssef.trabelsi@medianet.test',
    type: 'COLIS',
    emplacement: 'B1',
    transporteur: 'Aramex',
    jours: 1,
    statut: 'NOTIFIE',
    envois: [],
    role: 'reçu hier : rien à faire',
  },
  {
    site: 'TUN',
    membre: 'leila.mansour@cochef.test',
    type: 'LETTRE',
    emplacement: 'A1',
    transporteur: 'La Poste Tunisienne',
    jours: 3,
    statut: 'NOTIFIE',
    envois: [],
    role: '« Lancer maintenant » lui envoie la 1re relance',
  },
  {
    site: 'TUN',
    membre: 'sarra.benali@medianet.test',
    type: 'LETTRE',
    emplacement: 'A2',
    transporteur: 'La Poste Tunisienne',
    jours: 7,
    statut: 'RELANCE',
    envois: [{ type: 'RELANCE_1', ilYa: 4 }],
    role: '« Lancer maintenant » lui envoie la 2e relance',
  },
  {
    site: 'TUN',
    membre: 'salma.dridi@wynkd.test',
    type: 'COLIS',
    emplacement: 'B1',
    transporteur: 'DHL Express',
    jours: 5,
    statut: 'RELANCE',
    envois: [{ type: 'RELANCE_1', ilYa: 2 }],
    role: 'étape J+3 (1re relance faite)',
  },
  {
    site: 'TUN',
    membre: 'amine.gharbi@ifm.test',
    type: 'RECOMMANDE',
    emplacement: 'A2',
    transporteur: 'Rapid-Poste',
    numeroTracking: 'RR123456789TN',
    jours: 8,
    statut: 'RELANCE',
    envois: [
      { type: 'RELANCE_1', ilYa: 5 },
      { type: 'RELANCE_2', ilYa: 1 },
    ],
    role: 'étape J+7 (2 relances faites)',
  },
  {
    site: 'TUN',
    membre: 'hela.bensalah@emely.test',
    type: 'LETTRE',
    emplacement: 'A1',
    transporteur: 'La Poste Tunisienne',
    jours: 11,
    statut: 'RELANCE',
    envois: [
      { type: 'RELANCE_1', ilYa: 8 },
      { type: 'RELANCE_2', ilYa: 4 },
      { type: 'ALERTE_MANAGER', ilYa: 1 },
    ],
    role: 'étape J+10 (manager alerté)',
  },
  {
    site: 'TUN',
    membre: 'rim.hadded@ifm.test',
    type: 'COLIS',
    emplacement: 'S1',
    transporteur: 'Aramex',
    jours: 16,
    statut: 'A_RETOURNER',
    envois: [
      { type: 'RELANCE_1', ilYa: 13 },
      { type: 'RELANCE_2', ilYa: 9 },
      { type: 'ALERTE_MANAGER', ilYa: 6 },
    ],
    role: 'retour à valider',
  },
  {
    site: 'TUN',
    membre: null,
    societe: 'Medianet',
    type: 'CADEAU',
    emplacement: 'S1',
    jours: 18,
    statut: 'A_RETOURNER',
    envois: [
      { type: 'RELANCE_1', ilYa: 15 },
      { type: 'RELANCE_2', ilYa: 11 },
      { type: 'ALERTE_MANAGER', ilYa: 8 },
    ],
    role: 'retour à valider (toute la société)',
  },
  {
    site: 'TUN',
    membre: 'salma.dridi@wynkd.test',
    type: 'COLIS',
    emplacement: 'B1',
    transporteur: 'DHL Express',
    jours: 15,
    statut: 'NOTIFIE',
    envois: [],
    role: '« Lancer maintenant » le propose au retour',
  },
  // ── La Charguia ──
  {
    site: 'CHA',
    membre: 'mehdi.jaziri@keef.test',
    type: 'COLIS',
    emplacement: 'B1',
    transporteur: 'Aramex',
    jours: 4,
    statut: 'RELANCE',
    envois: [{ type: 'RELANCE_1', ilYa: 1 }],
    role: 'étape J+3',
  },
  {
    site: 'CHA',
    membre: 'karim.hammami@vegana.test',
    type: 'LETTRE',
    emplacement: 'A1',
    transporteur: 'La Poste Tunisienne',
    jours: 12,
    statut: 'RELANCE',
    envois: [
      { type: 'RELANCE_1', ilYa: 9 },
      { type: 'RELANCE_2', ilYa: 5 },
      { type: 'ALERTE_MANAGER', ilYa: 2 },
    ],
    role: 'étape J+10',
  },
];

/** « 20261211 » : la date à Tunis d'un instant. */
function jourCompact(instant: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Tunis' })
    .format(instant)
    .replaceAll('-', '');
}

async function main() {
  // 1. On retire les anciens courriers de démonstration (sauf ceux qui ont été remis : un retrait est définitif).
  const anciens = await prisma.courrierEntrant.findMany({
    where: { numeroInterne: { contains: '-9' }, retraitId: null },
    select: { id: true, numeroInterne: true },
  });
  const ids = anciens.filter((c) => /-9\d{3}$/.test(c.numeroInterne)).map((c) => c.id);
  if (ids.length > 0) {
    await prisma.notification.deleteMany({ where: { courrierId: { in: ids } } });
    await prisma.photo.deleteMany({ where: { courrierId: { in: ids } } });
    await prisma.codeRetrait.deleteMany({ where: { courrierId: { in: ids } } });
    await prisma.courrierEntrant.deleteMany({ where: { id: { in: ids } } });
  }

  const sites = Object.fromEntries((await prisma.site.findMany()).map((s) => [s.code, s]));
  const agents = {
    TUN: await prisma.utilisateur.findUniqueOrThrow({
      where: { email: 'accueil.tunis@startupvillage.tn' },
    }),
    CHA: await prisma.utilisateur.findUniqueOrThrow({
      where: { email: 'accueil.charguia@startupvillage.tn' },
    }),
  };
  const managers = {
    TUN: 'manager.tunis@startupvillage.tn',
    CHA: 'manager.charguia@startupvillage.tn',
  };

  let numero = 9001;
  for (const demo of COURRIERS) {
    const site = sites[demo.site];
    const membre = demo.membre
      ? await prisma.membre.findFirstOrThrow({
          where: { email: demo.membre, actif: true },
          include: { societe: true },
        })
      : null;
    const societe =
      membre?.societe ??
      (await prisma.societe.findFirstOrThrow({
        where: { raisonSociale: demo.societe, siteId: site.id },
      }));
    const emplacement = await prisma.emplacement.findUniqueOrThrow({
      where: { siteId_code: { siteId: site.id, code: demo.emplacement } },
    });
    const transporteur = demo.transporteur
      ? await prisma.transporteur.findFirst({ where: { nom: demo.transporteur } })
      : null;

    const maintenant = Date.now();
    const dateReception = new Date(maintenant - demo.jours * JOUR);
    // Numéro libre (un courrier de démonstration déjà remis garde le sien).
    let numeroInterne: string;
    do {
      numeroInterne = `${site.code}-${jourCompact(dateReception)}-${numero++}`;
    } while (await prisma.courrierEntrant.findUnique({ where: { numeroInterne } }));

    const courrier = await prisma.courrierEntrant.create({
      data: {
        numeroInterne,
        siteId: site.id,
        type: demo.type,
        priorite: 'NORMALE',
        confidentialite: demo.type === 'DOCUMENT_CONFIDENTIEL' ? 'CONFIDENTIEL' : 'STANDARD',
        statut: demo.statut,
        dateReception,
        numeroTracking: demo.numeroTracking ?? null,
        societeId: societe.id,
        membreId: membre?.id ?? null,
        emplacementId: emplacement.id,
        transporteurId: transporteur?.id ?? null,
        enregistreParId: agents[demo.site].id,
      },
    });
    await prisma.codeRetrait.create({
      data: {
        courrierId: courrier.id,
        token: randomBytes(32).toString('base64url'),
        creeLe: dateReception,
      },
    });

    // L'email d'arrivée, puis les relances déjà parties.
    const emailDestinataire = membre?.email ?? societe.email;
    const envois = [{ type: 'ARRIVEE' as TypeNotification, ilYa: demo.jours }, ...demo.envois];
    for (const envoi of envois) {
      await prisma.notification.create({
        data: {
          courrierId: courrier.id,
          canal: 'EMAIL',
          type: envoi.type,
          destinataireEmail:
            envoi.type === 'ALERTE_MANAGER' ? managers[demo.site] : emailDestinataire,
          statutEnvoi: 'ENVOYE',
          tentatives: 1,
          dateEnvoi: new Date(maintenant - envoi.ilYa * JOUR),
        },
      });
    }
    console.log(`  ${numeroInterne}  J+${String(demo.jours).padEnd(2)}  ${demo.role}`);
  }
  console.log(`\n${COURRIERS.length} courriers de démonstration créés.`);
}

main()
  .catch((erreur) => {
    console.error(erreur);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
