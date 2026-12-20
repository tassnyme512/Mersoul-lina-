/**
 * Test data for development.
 * Run: npm run db:seed
 * The script can be run again without creating duplicates (upsert on the unique fields).
 */
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';
import { PrismaClient, Role, ContractType } from '../src/generated/prisma/client.js';
import { hostCompany } from '../src/companies/host-company.js';

try {
  process.loadEnvFile('../.env');
} catch {
  // Variables already provided by the environment (Docker).
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

/** Password shared by every test account. Never use it in production. */
const TEST_PASSWORD = 'Mersoullina@2026';

const SITES = [
  {
    code: 'TUN',
    name: 'Startup Village Tunis',
    address: 'Rue du Lac Biwa, Les Berges du Lac',
    city: 'Tunis',
    phone: '+216 71 000 001',
    pickupHours: 'Du lundi au vendredi, 9h – 18h',
  },
  {
    code: 'CHA',
    name: 'Startup Village La Charguia',
    address: 'Rue de l’Énergie solaire, Charguia 1',
    city: 'Tunis',
    phone: '+216 71 000 002',
    pickupHours: 'Du lundi au vendredi, 8h30 – 17h30',
  },
];

const LOCATIONS = [
  { code: 'A1', label: 'Étagère A – niveau 1', capacity: 20 },
  { code: 'A2', label: 'Étagère A – niveau 2', capacity: 20 },
  { code: 'B1', label: 'Étagère B – colis volumineux', capacity: 8 },
  { code: 'S1', label: 'Armoire sécurisée', capacity: 10 },
];

const CARRIERS = [
  { name: 'La Poste Tunisienne', trackingUrl: 'https://www.poste.tn' },
  { name: 'Rapid-Poste', trackingUrl: 'https://www.poste.tn' },
  { name: 'Aramex', trackingUrl: 'https://www.aramex.com/track' },
  { name: 'DHL Express', trackingUrl: 'https://www.dhl.com/tn-fr/home/suivi.html' },
];

const COMPANIES: Record<
  string,
  {
    companyName: string;
    taxId: string;
    email: string;
    officeNumber: string | null;
    contractType: ContractType;
    members: { firstName: string; lastName: string; email: string }[];
  }[]
> = {
  // Real companies linked to Startup Village (public names). Tax ids, offices and members: fictional.
  // Emails end in .test: no real email can go to these companies, even by mistake.
  TUN: [
    {
      companyName: 'Medianet',
      taxId: '1234567A/A/M/000',
      email: 'contact@medianet.test',
      officeNumber: 'B-101',
      contractType: ContractType.PRIVATE_OFFICE,
      members: [
        { firstName: 'Sarra', lastName: 'Ben Ali', email: 'sarra.benali@medianet.test' },
        { firstName: 'Youssef', lastName: 'Trabelsi', email: 'youssef.trabelsi@medianet.test' },
      ],
    },
    {
      companyName: 'IFM',
      taxId: '2345678B/A/M/000',
      email: 'contact@ifm.test',
      officeNumber: 'B-108',
      contractType: ContractType.PRIVATE_OFFICE,
      members: [
        { firstName: 'Amine', lastName: 'Gharbi', email: 'amine.gharbi@ifm.test' },
        { firstName: 'Rim', lastName: 'Hadded', email: 'rim.hadded@ifm.test' },
      ],
    },
    {
      companyName: 'Cochef',
      taxId: '3456789C/A/M/000',
      email: 'contact@cochef.test',
      officeNumber: 'OS-12',
      contractType: ContractType.OPEN_SPACE,
      members: [{ firstName: 'Leila', lastName: 'Mansour', email: 'leila.mansour@cochef.test' }],
    },
    {
      companyName: 'WYNKD',
      taxId: '6789012F/A/M/000',
      email: 'hello@wynkd.test',
      officeNumber: 'OS-15',
      contractType: ContractType.OPEN_SPACE,
      members: [{ firstName: 'Salma', lastName: 'Dridi', email: 'salma.dridi@wynkd.test' }],
    },
    {
      companyName: 'Emely',
      taxId: '7890123G/A/M/000',
      email: 'contact@emely.test',
      officeNumber: null,
      contractType: ContractType.DOMICILIATION,
      members: [{ firstName: 'Hela', lastName: 'Ben Salah', email: 'hela.bensalah@emely.test' }],
    },
  ],
  CHA: [
    {
      companyName: 'Keef',
      taxId: '4567890D/A/M/000',
      email: 'team@keef.test',
      officeNumber: 'C-201',
      contractType: ContractType.PRIVATE_OFFICE,
      members: [
        { firstName: 'Mehdi', lastName: 'Jaziri', email: 'mehdi.jaziri@keef.test' },
        { firstName: 'Ines', lastName: 'Bouaziz', email: 'ines.bouaziz@keef.test' },
      ],
    },
    {
      companyName: 'Vegana',
      taxId: '5678901E/A/M/000',
      email: 'contact@vegana.test',
      officeNumber: 'C-204',
      contractType: ContractType.PRIVATE_OFFICE,
      members: [{ firstName: 'Karim', lastName: 'Hammami', email: 'karim.hammami@vegana.test' }],
    },
    {
      companyName: 'Citrustech',
      taxId: '9012345J/A/M/000',
      email: 'contact@citrustech.test',
      officeNumber: 'OS-03',
      contractType: ContractType.OPEN_SPACE,
      members: [{ firstName: 'Bilel', lastName: 'Mejri', email: 'bilel.mejri@citrustech.test' }],
    },
    {
      companyName: 'Weefarm',
      taxId: '8901234H/A/M/000',
      email: 'contact@weefarm.test',
      officeNumber: null,
      contractType: ContractType.DOMICILIATION,
      members: [
        { firstName: 'Yasmine', lastName: 'Ferchichi', email: 'yasmine.ferchichi@weefarm.test' },
      ],
    },
  ],
};

async function main() {
  const password = await bcrypt.hash(TEST_PASSWORD, 10);
  const sitesByCode: Record<string, string> = {};

  // 1. Sites, reminder settings and locations
  for (const data of SITES) {
    const site = await prisma.site.upsert({
      where: { code: data.code },
      update: data,
      create: { ...data, settings: { create: {} } },
    });
    sitesByCode[site.code] = site.id;

    // The site's own "Startup Village" company (site team, manager).
    const host = hostCompany(site.code);
    await prisma.company.upsert({
      where: { taxId: host.taxId },
      update: {},
      create: { ...host, siteId: site.id },
    });

    for (const location of LOCATIONS) {
      await prisma.location.upsert({
        where: { siteId_code: { siteId: site.id, code: location.code } },
        update: location,
        create: { ...location, siteId: site.id },
      });
    }
  }

  // 2. Carriers (shared by every site)
  for (const carrier of CARRIERS) {
    await prisma.carrier.upsert({
      where: { name: carrier.name },
      update: carrier,
      create: carrier,
    });
  }

  // 3. Companies and members
  for (const [siteCode, companies] of Object.entries(COMPANIES)) {
    for (const { members, ...data } of companies) {
      const company = await prisma.company.upsert({
        where: { taxId: data.taxId },
        update: data,
        create: { ...data, siteId: sitesByCode[siteCode] },
      });

      for (const member of members) {
        await prisma.member.upsert({
          where: { companyId_email: { companyId: company.id, email: member.email } },
          update: member,
          create: { ...member, companyId: company.id },
        });
      }

      // Members removed from this list are deactivated (not deleted: they may have mail).
      await prisma.member.updateMany({
        where: { companyId: company.id, email: { notIn: members.map((m) => m.email) } },
        data: { active: false },
      });
    }
  }

  // 4. Users: a super admin (every site), then a manager and a receptionist per site
  const users = [
    {
      firstName: 'Admin',
      lastName: 'Système',
      email: 'admin@startupvillage.tn',
      role: Role.SUPER_ADMIN,
      sites: ['TUN', 'CHA'],
    },
    {
      firstName: 'Nadia',
      lastName: 'Khelifi',
      email: 'manager.tunis@startupvillage.tn',
      role: Role.MANAGER,
      sites: ['TUN'],
    },
    {
      firstName: 'Omar',
      lastName: 'Saidi',
      email: 'manager.charguia@startupvillage.tn',
      role: Role.MANAGER,
      sites: ['CHA'],
    },
    {
      firstName: 'Rania',
      lastName: 'Ayari',
      email: 'accueil.tunis@startupvillage.tn',
      role: Role.RECEPTIONIST,
      sites: ['TUN'],
    },
    {
      firstName: 'Hatem',
      lastName: 'Chaabane',
      email: 'accueil.charguia@startupvillage.tn',
      role: Role.RECEPTIONIST,
      sites: ['CHA'],
    },
  ];

  for (const { sites, ...data } of users) {
    const links = sites.map((code) => ({ id: sitesByCode[code] }));
    await prisma.user.upsert({
      where: { email: data.email },
      update: { ...data, sites: { set: links } },
      create: { ...data, password, sites: { connect: links } },
    });
  }

  console.log('Test data created:');
  console.log(
    `- ${SITES.length} sites, ${LOCATIONS.length} locations per site, ${CARRIERS.length} carriers`,
  );
  console.log(`- ${Object.values(COMPANIES).flat().length} companies and their members`);
  console.log(`- ${users.length} users (password: ${TEST_PASSWORD})`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
