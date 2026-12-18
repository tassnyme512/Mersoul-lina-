/**
 * Demo data: mail at every stage of the reminders.
 * Run: npm run db:demo   (after npm run db:seed)
 *
 * - Demo mails have a number ending in 9xxx (e.g. TUN-20261211-9003).
 * - Running the script again replaces the demo mails that were not picked up with new ones,
 *   with dates recomputed from today.
 * - It also adds a 30-day history (numbers in 8xxx): mail received then picked up,
 *   so the dashboard has curves. When run again, it only fills in the missing days
 *   (a pickup is final: it is never deleted).
 * - For development only.
 */
import { randomBytes } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  PrismaClient,
  type MailStatus,
  type MailType,
  type NotificationType,
} from '../src/generated/prisma/client.js';

try {
  process.loadEnvFile('../.env');
} catch {
  // Variables already provided by the environment (Docker).
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const DAY = 24 * 60 * 60 * 1000;

interface DemoMail {
  site: 'TUN' | 'CHA';
  /** Email of the recipient member, or null for "the whole company" (company required then). */
  member: string | null;
  company?: string;
  type: MailType;
  location: string;
  carrier?: string;
  trackingNumber?: string;
  /** Age in days (received date = today minus this number of days). */
  days: number;
  status: MailStatus;
  /** Notifications already sent: type and how many days ago. */
  sendings: { type: NotificationType; daysAgo: number }[];
  /** What this mail shows on the Reminders screen. */
  role: string;
}

const MAILS: DemoMail[] = [
  // ── Tunis ──
  {
    site: 'TUN',
    member: 'youssef.trabelsi@medianet.test',
    type: 'PARCEL',
    location: 'B1',
    carrier: 'Aramex',
    days: 1,
    status: 'NOTIFIED',
    sendings: [],
    role: 'received yesterday: nothing to do',
  },
  {
    site: 'TUN',
    member: 'leila.mansour@cochef.test',
    type: 'LETTER',
    location: 'A1',
    carrier: 'La Poste Tunisienne',
    days: 3,
    status: 'NOTIFIED',
    sendings: [],
    role: '"Lancer maintenant" sends it the 1st reminder',
  },
  {
    site: 'TUN',
    member: 'sarra.benali@medianet.test',
    type: 'LETTER',
    location: 'A2',
    carrier: 'La Poste Tunisienne',
    days: 7,
    status: 'REMINDED',
    sendings: [{ type: 'REMINDER_1', daysAgo: 4 }],
    role: '"Lancer maintenant" sends it the 2nd reminder',
  },
  {
    site: 'TUN',
    member: 'salma.dridi@wynkd.test',
    type: 'PARCEL',
    location: 'B1',
    carrier: 'DHL Express',
    days: 5,
    status: 'REMINDED',
    sendings: [{ type: 'REMINDER_1', daysAgo: 2 }],
    role: 'step D+3 (1st reminder done)',
  },
  {
    site: 'TUN',
    member: 'amine.gharbi@ifm.test',
    type: 'REGISTERED',
    location: 'A2',
    carrier: 'Rapid-Poste',
    trackingNumber: 'RR123456789TN',
    days: 8,
    status: 'REMINDED',
    sendings: [
      { type: 'REMINDER_1', daysAgo: 5 },
      { type: 'REMINDER_2', daysAgo: 1 },
    ],
    role: 'step D+7 (2 reminders done)',
  },
  {
    site: 'TUN',
    member: 'hela.bensalah@emely.test',
    type: 'LETTER',
    location: 'A1',
    carrier: 'La Poste Tunisienne',
    days: 11,
    status: 'REMINDED',
    sendings: [
      { type: 'REMINDER_1', daysAgo: 8 },
      { type: 'REMINDER_2', daysAgo: 4 },
      { type: 'MANAGER_ALERT', daysAgo: 1 },
    ],
    role: 'step D+10 (manager alerted)',
  },
  {
    site: 'TUN',
    member: 'rim.hadded@ifm.test',
    type: 'PARCEL',
    location: 'S1',
    carrier: 'Aramex',
    days: 16,
    status: 'TO_RETURN',
    sendings: [
      { type: 'REMINDER_1', daysAgo: 13 },
      { type: 'REMINDER_2', daysAgo: 9 },
      { type: 'MANAGER_ALERT', daysAgo: 6 },
    ],
    role: 'return to validate',
  },
  {
    site: 'TUN',
    member: null,
    company: 'Medianet',
    type: 'GIFT',
    location: 'S1',
    days: 18,
    status: 'TO_RETURN',
    sendings: [
      { type: 'REMINDER_1', daysAgo: 15 },
      { type: 'REMINDER_2', daysAgo: 11 },
      { type: 'MANAGER_ALERT', daysAgo: 8 },
    ],
    role: 'return to validate (whole company)',
  },
  {
    site: 'TUN',
    member: 'salma.dridi@wynkd.test',
    type: 'PARCEL',
    location: 'B1',
    carrier: 'DHL Express',
    days: 15,
    status: 'NOTIFIED',
    sendings: [],
    role: '"Lancer maintenant" proposes it for return',
  },
  // ── La Charguia ──
  {
    site: 'CHA',
    member: 'mehdi.jaziri@keef.test',
    type: 'PARCEL',
    location: 'B1',
    carrier: 'Aramex',
    days: 4,
    status: 'REMINDED',
    sendings: [{ type: 'REMINDER_1', daysAgo: 1 }],
    role: 'step D+3',
  },
  {
    site: 'CHA',
    member: 'karim.hammami@vegana.test',
    type: 'LETTER',
    location: 'A1',
    carrier: 'La Poste Tunisienne',
    days: 12,
    status: 'REMINDED',
    sendings: [
      { type: 'REMINDER_1', daysAgo: 9 },
      { type: 'REMINDER_2', daysAgo: 5 },
      { type: 'MANAGER_ALERT', daysAgo: 2 },
    ],
    role: 'step D+10',
  },
];

/** "20261211": the Tunis date of an instant. */
function compactDay(instant: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Tunis' })
    .format(instant)
    .replaceAll('-', '');
}

/** Reproducible pseudo-random draw (same figures on every run for a given day). */
function pseudoRandom(seed: string): number {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

const HISTORY_TYPES: MailType[] = ['LETTER', 'LETTER', 'LETTER', 'PARCEL', 'PARCEL', 'REGISTERED'];

/**
 * History of the last 30 days: mail received every working day then picked up
 * (most within 24 h, some after 2 or 3 days), and a few incidents.
 */
async function history(
  sites: Record<string, { id: string; code: string }>,
  agents: Record<'TUN' | 'CHA', { id: string }>,
) {
  const now = Date.now();
  let createdCount = 0;
  let pickedUpCount = 0;
  for (const code of ['TUN', 'CHA'] as const) {
    const site = sites[code];
    const members = await prisma.member.findMany({
      where: { active: true, company: { siteId: site.id } },
      include: { company: true },
      orderBy: { email: 'asc' },
    });
    const locations = await prisma.location.findMany({
      where: { siteId: site.id, active: true, code: { in: ['A1', 'A2', 'B1'] } },
    });
    if (!members.length || !locations.length) continue;

    for (let daysAgo = 30; daysAgo >= 1; daysAgo--) {
      const day = new Date(now - daysAgo * DAY);
      const compact = compactDay(day);
      // Already done in a previous run?
      const already = await prisma.incomingMail.count({
        where: { siteId: site.id, internalNumber: { startsWith: `${code}-${compact}-8` } },
      });
      if (already) continue;

      const weekDay = new Date(
        `${compact.slice(0, 4)}-${compact.slice(4, 6)}-${compact.slice(6)}T12:00:00Z`,
      ).getUTCDay();
      const weekEnd = weekDay === 0 || weekDay === 6;
      const base = code === 'TUN' ? 6 : 3;
      const count = weekEnd ? 0 : Math.round(base * (0.5 + pseudoRandom(`${code}${compact}`)));

      for (let n = 0; n < count; n++) {
        const seed = `${code}${compact}${n}`;
        const member = members[Math.floor(pseudoRandom(`m${seed}`) * members.length)];
        // Received between 8:00 and 16:00 (Tunis time).
        const tunisMidnight = Date.parse(
          `${compact.slice(0, 4)}-${compact.slice(4, 6)}-${compact.slice(6)}T00:00:00+01:00`,
        );
        const receivedAt = new Date(
          tunisMidnight + (8 + pseudoRandom(`h${seed}`) * 8) * 60 * 60 * 1000,
        );
        // Pickup delay: 60% the same day, 25% the next day, 15% after 2 to 4 days.
        const t = pseudoRandom(`r${seed}`);
        const hours = t < 0.6 ? 1 + t * 30 : t < 0.85 ? 24 + (t - 0.6) * 90 : 50 + (t - 0.85) * 400;
        const pickedUpAt = new Date(receivedAt.getTime() + hours * 60 * 60 * 1000);
        const pickedUp = pickedUpAt.getTime() < now;

        const type = HISTORY_TYPES[Math.floor(pseudoRandom(`t${seed}`) * HISTORY_TYPES.length)];
        const mail = await prisma.incomingMail.create({
          data: {
            internalNumber: `${code}-${compact}-${8001 + n}`,
            siteId: site.id,
            type,
            priority: 'NORMAL',
            confidentiality: 'STANDARD',
            status: pickedUp ? 'PICKED_UP' : 'NOTIFIED',
            receivedAt,
            companyId: member.companyId,
            memberId: member.id,
            locationId: locations[n % locations.length].id,
            registeredById: agents[code].id,
          },
        });
        await prisma.notification.create({
          data: {
            mailId: mail.id,
            channel: 'EMAIL',
            type: 'ARRIVAL',
            recipientEmail: member.email,
            sendStatus: 'SENT',
            attempts: 1,
            sentAt: receivedAt,
          },
        });
        createdCount++;
        if (pickedUp) {
          // No real signature for these pickups: the proof is shown without an image.
          await prisma.pickup.create({
            data: {
              dateTime: pickedUpAt,
              ipAddress: '127.0.0.1',
              signatureUrl: 'retraits/demonstration.png',
              idDocumentType: 'CIN',
              idDocumentLastChars: String(1000 + Math.floor(pseudoRandom(`p${seed}`) * 9000)),
              collectorName: `${member.firstName} ${member.lastName}`,
              memberId: member.id,
              agentId: agents[code].id,
              mails: { connect: { id: mail.id } },
            },
          });
          pickedUpCount++;
        } else {
          await prisma.pickupCode.create({
            data: {
              mailId: mail.id,
              token: randomBytes(32).toString('base64url'),
              createdAt: receivedAt,
            },
          });
        }
        // An incident now and then (damaged parcel), for the incident rate.
        if (type === 'PARCEL' && pseudoRandom(`i${seed}`) < 0.12) {
          await prisma.incident.create({
            data: {
              mailId: mail.id,
              type: 'DAMAGED',
              description: 'Carton abîmé à la livraison.',
              declaredAt: receivedAt,
              declaredById: agents[code].id,
            },
          });
        }
      }
    }
  }
  console.log(
    `History: ${createdCount} mails added over 30 days, ${pickedUpCount} of them picked up.`,
  );
}

/**
 * Incidents in every state and a few outgoing items (Incidents and "Courrier sortant" screens).
 * Only created once: a second run changes nothing.
 */
async function incidentsAndOutgoing(
  sites: Record<string, { id: string; code: string }>,
  agents: Record<'TUN' | 'CHA', { id: string }>,
) {
  const managers = await prisma.user.findMany({ where: { role: 'MANAGER' } });
  const managerOf = (siteId: string) =>
    managers.find((m) => m.email.includes(siteId === sites.TUN.id ? 'tunis' : 'charguia'));

  // Incidents older than 2 days have been handled by the manager.
  const old = await prisma.incident.findMany({
    where: { status: 'OPEN', declaredAt: { lt: new Date(Date.now() - 2 * DAY) } },
    include: { mail: { select: { siteId: true } } },
  });
  for (const incident of old) {
    await prisma.incident.update({
      where: { id: incident.id },
      data: {
        status: 'RESOLVED',
        resolution: 'Société prévenue, photos transmises au transporteur.',
        resolvedAt: new Date(incident.declaredAt.getTime() + 2 * DAY),
        resolvedById: managerOf(incident.mail.siteId)?.id ?? null,
      },
    });
  }

  // One open incident of each other kind, on recent mail of Tunis.
  if (!(await prisma.incident.count({ where: { type: { in: ['WRONG_RECIPIENT', 'LOST'] } } }))) {
    const recent = await prisma.incomingMail.findMany({
      where: { siteId: sites.TUN.id, internalNumber: { contains: '-8' } },
      orderBy: { receivedAt: 'desc' },
      take: 2,
    });
    const examples = [
      { type: 'WRONG_RECIPIENT' as const, text: 'Lettre remise à un membre d’une autre société.' },
      { type: 'LOST' as const, text: 'Colis introuvable à l’emplacement indiqué.' },
    ];
    for (const [index, mail] of recent.entries()) {
      await prisma.incident.create({
        data: {
          mailId: mail.id,
          type: examples[index].type,
          description: examples[index].text,
          declaredById: agents.TUN.id,
        },
      });
    }
  }

  // Outgoing items of Tunis: one to prepare, one sent, two delivered.
  if (!(await prisma.outgoingMail.count({ where: { siteId: sites.TUN.id } }))) {
    const companies = await prisma.company.findMany({
      where: { siteId: sites.TUN.id, active: true },
      orderBy: { companyName: 'asc' },
      take: 4,
    });
    const carriers = await prisma.carrier.findMany({ where: { active: true } });
    const items = [
      {
        daysAgo: 0,
        status: 'PREPARED',
        recipient: 'Cabinet Haddad',
        address: '12 rue de la Liberté, 3000 Sfax',
      },
      {
        daysAgo: 1,
        status: 'SENT',
        recipient: 'Port de Radès',
        address: 'Zone portuaire, 2040 Radès',
      },
      {
        daysAgo: 2,
        status: 'DELIVERED',
        recipient: "Banque de l'Habitat",
        address: '18 avenue Mohamed V, 1002 Tunis',
      },
      {
        daysAgo: 4,
        status: 'DELIVERED',
        recipient: 'Ministère des Finances',
        address: 'Place du Gouvernement, 1008 Tunis',
      },
    ] as const;
    for (const [index, item] of items.entries()) {
      const createdAt = new Date(Date.now() - item.daysAgo * DAY - 2 * 3_600_000);
      await prisma.outgoingMail.create({
        data: {
          internalNumber: `TUN-S-${compactDay(createdAt)}-${String(index + 1).padStart(4, '0')}`,
          siteId: sites.TUN.id,
          companyId: companies[index % companies.length].id,
          recipient: item.recipient,
          address: item.address,
          carrierId: index === 2 ? null : (carriers[index % carriers.length]?.id ?? null),
          trackingNumber: item.status === 'PREPARED' ? null : `TN${70451200 + index}`,
          status: item.status,
          sentAt: item.status === 'PREPARED' ? null : new Date(createdAt.getTime() + 3_600_000),
          deliveredAt: item.status === 'DELIVERED' ? new Date(createdAt.getTime() + DAY) : null,
          registeredById: agents.TUN.id,
          createdAt,
        },
      });
    }
  }
  console.log('Incidents and outgoing mail ready.');
}

async function main() {
  // 1. Remove the old demo mails (except those handed over: a pickup is final).
  const older = await prisma.incomingMail.findMany({
    where: { internalNumber: { contains: '-9' }, pickupId: null },
    select: { id: true, internalNumber: true },
  });
  const ids = older.filter((c) => /-9\d{3}$/.test(c.internalNumber)).map((c) => c.id);
  if (ids.length > 0) {
    await prisma.notification.deleteMany({ where: { mailId: { in: ids } } });
    await prisma.photo.deleteMany({ where: { mailId: { in: ids } } });
    await prisma.pickupCode.deleteMany({ where: { mailId: { in: ids } } });
    await prisma.incomingMail.deleteMany({ where: { id: { in: ids } } });
  }

  const sites = Object.fromEntries((await prisma.site.findMany()).map((s) => [s.code, s]));
  const agents = {
    TUN: await prisma.user.findUniqueOrThrow({
      where: { email: 'accueil.tunis@startupvillage.tn' },
    }),
    CHA: await prisma.user.findUniqueOrThrow({
      where: { email: 'accueil.charguia@startupvillage.tn' },
    }),
  };
  const managers = {
    TUN: 'manager.tunis@startupvillage.tn',
    CHA: 'manager.charguia@startupvillage.tn',
  };

  let number = 9001;
  for (const demo of MAILS) {
    const site = sites[demo.site];
    const member = demo.member
      ? await prisma.member.findFirstOrThrow({
          where: { email: demo.member, active: true },
          include: { company: true },
        })
      : null;
    const company =
      member?.company ??
      (await prisma.company.findFirstOrThrow({
        where: { companyName: demo.company, siteId: site.id },
      }));
    const location = await prisma.location.findUniqueOrThrow({
      where: { siteId_code: { siteId: site.id, code: demo.location } },
    });
    const carrier = demo.carrier
      ? await prisma.carrier.findFirst({ where: { name: demo.carrier } })
      : null;

    const now = Date.now();
    const receivedAt = new Date(now - demo.days * DAY);
    // Free number (a demo mail already handed over keeps its own).
    let internalNumber: string;
    do {
      internalNumber = `${site.code}-${compactDay(receivedAt)}-${number++}`;
    } while (await prisma.incomingMail.findUnique({ where: { internalNumber } }));

    const mail = await prisma.incomingMail.create({
      data: {
        internalNumber,
        siteId: site.id,
        type: demo.type,
        priority: 'NORMAL',
        confidentiality: demo.type === 'DOCUMENT_CONFIDENTIAL' ? 'CONFIDENTIAL' : 'STANDARD',
        status: demo.status,
        receivedAt,
        trackingNumber: demo.trackingNumber ?? null,
        companyId: company.id,
        memberId: member?.id ?? null,
        locationId: location.id,
        carrierId: carrier?.id ?? null,
        registeredById: agents[demo.site].id,
      },
    });
    await prisma.pickupCode.create({
      data: {
        mailId: mail.id,
        token: randomBytes(32).toString('base64url'),
        createdAt: receivedAt,
      },
    });

    // The arrival email, then the reminders already sent.
    const recipientEmail = member?.email ?? company.email;
    const sendings = [
      { type: 'ARRIVAL' as NotificationType, daysAgo: demo.days },
      ...demo.sendings,
    ];
    for (const sending of sendings) {
      await prisma.notification.create({
        data: {
          mailId: mail.id,
          channel: 'EMAIL',
          type: sending.type,
          recipientEmail: sending.type === 'MANAGER_ALERT' ? managers[demo.site] : recipientEmail,
          sendStatus: 'SENT',
          attempts: 1,
          sentAt: new Date(now - sending.daysAgo * DAY),
        },
      });
    }
    console.log(`  ${internalNumber}  J+${String(demo.days).padEnd(2)}  ${demo.role}`);
  }
  console.log(`\n${MAILS.length} demo mails created.`);
  await history(sites, agents);
  await incidentsAndOutgoing(sites, agents);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
