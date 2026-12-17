/**
 * Tests de bout en bout du tableau de bord (DASH-01 à DASH-05, US-09 : « KPI affichés et cohérents »).
 * La base contient déjà des données : on compare les indicateurs avant et après nos propres courriers,
 * et on vérifie que les totaux se recoupent.
 */
import { Readable } from 'node:stream';
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { PNG } from 'pngjs';
import { AppModule } from '../src/app.module.js';
import { configurerApp } from '../src/configurer-app.js';
import { StockageService } from '../src/stockage/stockage.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { MailService } from '../src/mail/mail.service.js';

const MOT_DE_PASSE = 'Mersoullina@2026';
const HEURE = 60 * 60 * 1000;
const JOUR = 24 * HEURE;

class StockageEnMemoire {
  async onModuleInit() {}
  async enregistrer() {}
  async lire() {
    return { flux: Readable.from(Buffer.alloc(0)), typeContenu: 'image/png', taille: 0 };
  }
}

function signaturePng(): string {
  const image = new PNG({ width: 120, height: 40 });
  for (let i = 0; i < image.data.length; i += 4) {
    const trait = (i / 4) % 120 === Math.floor(i / 4 / 120) * 3;
    image.data[i] = image.data[i + 1] = image.data[i + 2] = trait ? 0 : 255;
    image.data[i + 3] = 255;
  }
  return `data:image/png;base64,${PNG.sync.write(image).toString('base64')}`;
}

interface Indicateurs {
  enAttente: {
    total: number;
    plusDe7Jours: number;
    parStatut: Record<string, number>;
    courbe: { enAttente: number }[];
  };
  volume: {
    parJour: { jour: string; total: number; parSite: Record<string, number> }[];
    total30Jours: number;
    total7Jours: number;
  };
  retrait: { tempsMoyenHeures: number | null; nombre30Jours: number };
  parSite: { code: string; enAttente: number }[];
  sites: { code: string }[];
  aTraiter: { comptesInactifs: unknown[] };
}

describe('Tableau de bord (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let accueilTunis: string;
  let managerTunis: string;
  let managerCharguia: string;
  let admin: string;
  let siteTunis: string;
  let medianet: { id: string };
  let sarra: { id: string };
  let emplacement: { id: string };

  const api = () => request(app.getHttpServer());
  const jeton = async (email: string) =>
    (await api().post('/api/auth/connexion').send({ email, motDePasse: MOT_DE_PASSE })).body
      .accessToken as string;
  const indicateurs = async (qui = managerTunis, siteId: string | null = siteTunis) =>
    (
      await api()
        .get(`/api/tableau-de-bord${siteId ? `?siteId=${siteId}` : ''}`)
        .set('Authorization', `Bearer ${qui}`)
        .expect(200)
    ).body as Indicateurs;

  async function courrierValide() {
    const creation = await api()
      .post('/api/courriers')
      .set('Authorization', `Bearer ${accueilTunis}`)
      .send({
        siteId: siteTunis,
        type: 'COLIS',
        societeId: medianet.id,
        membreId: sarra.id,
        emplacementId: emplacement.id,
      })
      .expect(201);
    await api()
      .post(`/api/courriers/${creation.body.id}/valider`)
      .set('Authorization', `Bearer ${accueilTunis}`)
      .expect(200);
    return creation.body.id as string;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(StockageService)
      .useValue(new StockageEnMemoire())
      .overrideProvider(MailService)
      .useValue({ envoyer: async () => {} })
      .compile();
    app = moduleRef.createNestApplication();
    configurerApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    accueilTunis = await jeton('accueil.tunis@startupvillage.tn');
    managerTunis = await jeton('manager.tunis@startupvillage.tn');
    managerCharguia = await jeton('manager.charguia@startupvillage.tn');
    admin = await jeton('admin@startupvillage.tn');
    siteTunis = (await prisma.site.findUniqueOrThrow({ where: { code: 'TUN' } })).id;
    medianet = await prisma.societe.findUniqueOrThrow({
      where: { matriculeFiscal: '1234567A/A/M/000' },
    });
    sarra = await prisma.membre.findFirstOrThrow({
      where: { societeId: medianet.id, prenom: 'Sarra', actif: true },
    });
    emplacement = await prisma.emplacement.create({
      data: {
        siteId: siteTunis,
        code: `D${Date.now().toString(36)}`,
        libelle: 'Test tableau de bord',
        capacite: 1000,
      },
    });
  });

  afterAll(async () => {
    await prisma.emplacement.update({ where: { id: emplacement.id }, data: { actif: false } });
    await app.close();
  });

  it('les indicateurs bougent exactement comme les courriers (US-09 : cohérents)', async () => {
    const avant = await indicateurs();

    // A : reçu maintenant ; B : reçu il y a 10 jours (plus de 7 jours) ; C : reçu il y a 30 h puis retiré.
    await courrierValide();
    const b = await courrierValide();
    await prisma.courrierEntrant.update({
      where: { id: b },
      data: { dateReception: new Date(Date.now() - 10 * JOUR) },
    });
    const c = await courrierValide();
    await prisma.courrierEntrant.update({
      where: { id: c },
      data: { dateReception: new Date(Date.now() - 30 * HEURE) },
    });
    await api()
      .post('/api/retraits')
      .set('Authorization', `Bearer ${accueilTunis}`)
      .send({
        courrierIds: [c],
        membreId: sarra.id,
        typePiece: 'CIN',
        pieceDerniersCaracteres: '4821',
        signature: signaturePng(),
      })
      .expect(201);

    const apres = await indicateurs();
    // DASH-02 : A et B attendent ; B depuis plus de 7 jours.
    expect(apres.enAttente.total - avant.enAttente.total).toBe(2);
    expect(apres.enAttente.plusDe7Jours - avant.enAttente.plusDe7Jours).toBe(1);
    // DASH-01 : 3 reçus sur 30 jours, dont A aujourd'hui.
    expect(apres.volume.total30Jours - avant.volume.total30Jours).toBe(3);
    expect(
      apres.volume.parJour.at(-1)!.total - avant.volume.parJour.at(-1)!.total,
    ).toBeGreaterThanOrEqual(1);
    // DASH-03 : un retrait de plus.
    expect(apres.retrait.nombre30Jours - avant.retrait.nombre30Jours).toBe(1);
  });

  it('les totaux se recoupent', async () => {
    const i = await indicateurs();
    const sommeStatuts = Object.values(i.enAttente.parStatut).reduce((a, b) => a + b, 0);
    expect(sommeStatuts).toBe(i.enAttente.total);
    expect(i.volume.parJour).toHaveLength(30);
    expect(i.volume.parJour.reduce((a, j) => a + j.total, 0)).toBe(i.volume.total30Jours);
    expect(i.volume.parJour.slice(-7).reduce((a, j) => a + j.total, 0)).toBe(i.volume.total7Jours);
    for (const jour of i.volume.parJour) {
      expect(Object.values(jour.parSite).reduce((a, b) => a + b, 0)).toBe(jour.total);
    }
    expect(i.enAttente.courbe).toHaveLength(14);
    // Le dernier point de la courbe (fin de journée) est le nombre en attente maintenant.
    expect(i.enAttente.courbe.at(-1)!.enAttente).toBe(i.enAttente.total);
  });

  it('DASH-03 : le temps moyen de retrait est la moyenne réelle (en heures)', async () => {
    const i = await indicateurs();
    const debut = new Date(Date.now() - 31 * JOUR);
    const retires = await prisma.courrierEntrant.findMany({
      where: { siteId: siteTunis, retrait: { dateHeure: { gte: debut } } },
      select: { dateReception: true, retrait: { select: { dateHeure: true } } },
    });
    expect(retires.length).toBeGreaterThan(0);
    // La fenêtre exacte commence à minuit (Tunis) il y a 29 jours : on ne garde que ces retraits-là.
    const minuit = Date.parse(`${i.volume.parJour[0].jour}T00:00:00Z`) - HEURE;
    const delais = retires
      .filter((r) => r.retrait!.dateHeure.getTime() >= minuit)
      .map((r) => (r.retrait!.dateHeure.getTime() - r.dateReception.getTime()) / HEURE);
    const attendu = Math.round((delais.reduce((a, b) => a + b, 0) / delais.length) * 10) / 10;
    expect(i.retrait.tempsMoyenHeures).toBeCloseTo(attendu, 0);
  });

  it('droits : pas pour l’accueil ; un manager ne voit que son site', async () => {
    await api()
      .get('/api/tableau-de-bord')
      .set('Authorization', `Bearer ${accueilTunis}`)
      .expect(403);
    await api()
      .get(`/api/tableau-de-bord?siteId=${siteTunis}`)
      .set('Authorization', `Bearer ${managerCharguia}`)
      .expect(403);
    const sansSite = await indicateurs(managerCharguia, null);
    expect(sansSite.sites.map((s) => s.code)).toEqual(['CHA']);
  });

  it('vue globale : tous les sites, comparaison et comptes inactifs', async () => {
    const global = await indicateurs(admin, null);
    expect(global.parSite.map((s) => s.code)).toEqual(['TUN', 'CHA']);
    expect(global.parSite.reduce((a, s) => a + s.enAttente, 0)).toBe(global.enAttente.total);
    expect(Array.isArray(global.aTraiter.comptesInactifs)).toBe(true);
  });
});
