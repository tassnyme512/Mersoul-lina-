/**
 * Données de test pour le développement.
 * Lancer : npm run db:seed
 * Le script peut être relancé sans créer de doublons (upsert sur les champs uniques).
 */
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';
import { PrismaClient, Role, TypeContrat } from '../src/generated/prisma/client.js';

try {
  process.loadEnvFile('../.env');
} catch {
  // Variables déjà fournies par l'environnement (Docker).
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

/** Mot de passe commun à tous les comptes de test. Ne jamais l'utiliser en production. */
const MOT_DE_PASSE_TEST = 'Mersoullina@2026';

const SITES = [
  {
    code: 'TUN',
    nom: 'Startup Village Tunis',
    adresse: 'Rue du Lac Biwa, Les Berges du Lac',
    ville: 'Tunis',
    telephone: '+216 71 000 001',
    horairesRetrait: 'Du lundi au vendredi, 9h – 18h',
  },
  {
    code: 'CHA',
    nom: 'Startup Village La Charguia',
    adresse: 'Rue de l’Énergie solaire, Charguia 1',
    ville: 'Tunis',
    telephone: '+216 71 000 002',
    horairesRetrait: 'Du lundi au vendredi, 8h30 – 17h30',
  },
];

const EMPLACEMENTS = [
  { code: 'A1', libelle: 'Étagère A – niveau 1', capacite: 20 },
  { code: 'A2', libelle: 'Étagère A – niveau 2', capacite: 20 },
  { code: 'B1', libelle: 'Étagère B – colis volumineux', capacite: 8 },
  { code: 'S1', libelle: 'Armoire sécurisée', capacite: 10 },
];

const TRANSPORTEURS = [
  { nom: 'La Poste Tunisienne', urlSuivi: 'https://www.poste.tn' },
  { nom: 'Rapid-Poste', urlSuivi: 'https://www.poste.tn' },
  { nom: 'Aramex', urlSuivi: 'https://www.aramex.com/track' },
  { nom: 'DHL Express', urlSuivi: 'https://www.dhl.com/tn-fr/home/suivi.html' },
];

const SOCIETES: Record<
  string,
  {
    raisonSociale: string;
    matriculeFiscal: string;
    email: string;
    numeroBureau: string | null;
    typeContrat: TypeContrat;
    membres: { prenom: string; nom: string; email: string }[];
  }[]
> = {
  // Sociétés réelles liées à Startup Village (noms publics). Matricules, bureaux et membres : fictifs.
  // Emails en .test : aucun vrai email ne peut partir vers ces entreprises, même par erreur.
  TUN: [
    {
      raisonSociale: 'Medianet',
      matriculeFiscal: '1234567A/A/M/000',
      email: 'contact@medianet.test',
      numeroBureau: 'B-101',
      typeContrat: TypeContrat.BUREAU_PRIVE,
      membres: [
        { prenom: 'Sarra', nom: 'Ben Ali', email: 'sarra.benali@medianet.test' },
        { prenom: 'Youssef', nom: 'Trabelsi', email: 'youssef.trabelsi@medianet.test' },
      ],
    },
    {
      raisonSociale: 'IFM',
      matriculeFiscal: '2345678B/A/M/000',
      email: 'contact@ifm.test',
      numeroBureau: 'B-108',
      typeContrat: TypeContrat.BUREAU_PRIVE,
      membres: [
        { prenom: 'Amine', nom: 'Gharbi', email: 'amine.gharbi@ifm.test' },
        { prenom: 'Rim', nom: 'Hadded', email: 'rim.hadded@ifm.test' },
      ],
    },
    {
      raisonSociale: 'Cochef',
      matriculeFiscal: '3456789C/A/M/000',
      email: 'contact@cochef.test',
      numeroBureau: 'OS-12',
      typeContrat: TypeContrat.OPEN_SPACE,
      membres: [{ prenom: 'Leila', nom: 'Mansour', email: 'leila.mansour@cochef.test' }],
    },
    {
      raisonSociale: 'WYNKD',
      matriculeFiscal: '6789012F/A/M/000',
      email: 'hello@wynkd.test',
      numeroBureau: 'OS-15',
      typeContrat: TypeContrat.OPEN_SPACE,
      membres: [{ prenom: 'Salma', nom: 'Dridi', email: 'salma.dridi@wynkd.test' }],
    },
    {
      raisonSociale: 'Emely',
      matriculeFiscal: '7890123G/A/M/000',
      email: 'contact@emely.test',
      numeroBureau: null,
      typeContrat: TypeContrat.DOMICILIATION,
      membres: [{ prenom: 'Hela', nom: 'Ben Salah', email: 'hela.bensalah@emely.test' }],
    },
  ],
  CHA: [
    {
      raisonSociale: 'Keef',
      matriculeFiscal: '4567890D/A/M/000',
      email: 'team@keef.test',
      numeroBureau: 'C-201',
      typeContrat: TypeContrat.BUREAU_PRIVE,
      membres: [
        { prenom: 'Mehdi', nom: 'Jaziri', email: 'mehdi.jaziri@keef.test' },
        { prenom: 'Ines', nom: 'Bouaziz', email: 'ines.bouaziz@keef.test' },
      ],
    },
    {
      raisonSociale: 'Vegana',
      matriculeFiscal: '5678901E/A/M/000',
      email: 'contact@vegana.test',
      numeroBureau: 'C-204',
      typeContrat: TypeContrat.BUREAU_PRIVE,
      membres: [{ prenom: 'Karim', nom: 'Hammami', email: 'karim.hammami@vegana.test' }],
    },
    {
      raisonSociale: 'Citrustech',
      matriculeFiscal: '9012345J/A/M/000',
      email: 'contact@citrustech.test',
      numeroBureau: 'OS-03',
      typeContrat: TypeContrat.OPEN_SPACE,
      membres: [{ prenom: 'Bilel', nom: 'Mejri', email: 'bilel.mejri@citrustech.test' }],
    },
    {
      raisonSociale: 'Weefarm',
      matriculeFiscal: '8901234H/A/M/000',
      email: 'contact@weefarm.test',
      numeroBureau: null,
      typeContrat: TypeContrat.DOMICILIATION,
      membres: [{ prenom: 'Yasmine', nom: 'Ferchichi', email: 'yasmine.ferchichi@weefarm.test' }],
    },
  ],
};

async function main() {
  const motDePasse = await bcrypt.hash(MOT_DE_PASSE_TEST, 10);
  const sitesParCode: Record<string, string> = {};

  // 1. Sites, paramètres de relance et emplacements
  for (const donnees of SITES) {
    const site = await prisma.site.upsert({
      where: { code: donnees.code },
      update: donnees,
      create: { ...donnees, parametres: { create: {} } },
    });
    sitesParCode[site.code] = site.id;

    for (const emplacement of EMPLACEMENTS) {
      await prisma.emplacement.upsert({
        where: { siteId_code: { siteId: site.id, code: emplacement.code } },
        update: emplacement,
        create: { ...emplacement, siteId: site.id },
      });
    }
  }

  // 2. Transporteurs (communs à tous les sites)
  for (const transporteur of TRANSPORTEURS) {
    await prisma.transporteur.upsert({
      where: { nom: transporteur.nom },
      update: transporteur,
      create: transporteur,
    });
  }

  // 3. Sociétés et membres
  for (const [codeSite, societes] of Object.entries(SOCIETES)) {
    for (const { membres, ...donnees } of societes) {
      const societe = await prisma.societe.upsert({
        where: { matriculeFiscal: donnees.matriculeFiscal },
        update: donnees,
        create: { ...donnees, siteId: sitesParCode[codeSite] },
      });

      for (const membre of membres) {
        await prisma.membre.upsert({
          where: { societeId_email: { societeId: societe.id, email: membre.email } },
          update: membre,
          create: { ...membre, societeId: societe.id },
        });
      }

      // Les membres retirés de cette liste sont désactivés (pas supprimés : ils peuvent avoir des courriers).
      await prisma.membre.updateMany({
        where: { societeId: societe.id, email: { notIn: membres.map((m) => m.email) } },
        data: { actif: false },
      });
    }
  }

  // 4. Utilisateurs : un super admin (tous les sites), puis un manager et un réceptionniste par site
  const utilisateurs = [
    {
      prenom: 'Admin',
      nom: 'Système',
      email: 'admin@startupvillage.tn',
      role: Role.SUPER_ADMIN,
      sites: ['TUN', 'CHA'],
    },
    {
      prenom: 'Nadia',
      nom: 'Khelifi',
      email: 'manager.tunis@startupvillage.tn',
      role: Role.MANAGER,
      sites: ['TUN'],
    },
    {
      prenom: 'Omar',
      nom: 'Saidi',
      email: 'manager.charguia@startupvillage.tn',
      role: Role.MANAGER,
      sites: ['CHA'],
    },
    {
      prenom: 'Rania',
      nom: 'Ayari',
      email: 'accueil.tunis@startupvillage.tn',
      role: Role.RECEPTIONNISTE,
      sites: ['TUN'],
    },
    {
      prenom: 'Hatem',
      nom: 'Chaabane',
      email: 'accueil.charguia@startupvillage.tn',
      role: Role.RECEPTIONNISTE,
      sites: ['CHA'],
    },
  ];

  for (const { sites, ...donnees } of utilisateurs) {
    const liens = sites.map((code) => ({ id: sitesParCode[code] }));
    await prisma.utilisateur.upsert({
      where: { email: donnees.email },
      update: { ...donnees, sites: { set: liens } },
      create: { ...donnees, motDePasse, sites: { connect: liens } },
    });
  }

  console.log('Données de test créées :');
  console.log(
    `- ${SITES.length} sites, ${EMPLACEMENTS.length} emplacements par site, ${TRANSPORTEURS.length} transporteurs`,
  );
  console.log(`- ${Object.values(SOCIETES).flat().length} sociétés et leurs membres`);
  console.log(`- ${utilisateurs.length} utilisateurs (mot de passe : ${MOT_DE_PASSE_TEST})`);
}

main()
  .catch((erreur) => {
    console.error(erreur);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
