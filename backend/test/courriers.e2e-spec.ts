/**
 * Tests de bout en bout de la réception d'un courrier (REC, US-02, US-03).
 * Prérequis : base Docker avec migrations et données de test.
 * Le stockage S3 est remplacé ici par un stockage en mémoire : pas besoin de RustFS pour ces tests.
 * Les emails ne partent pas (remplacés par une fonction vide).
 */
import { Readable } from 'node:stream';
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configurerApp } from '../src/configurer-app.js';
import { StockageService } from '../src/stockage/stockage.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { MailService } from '../src/mail/mail.service.js';

const MOT_DE_PASSE = 'Mersoullina@2026';
/** Plus petite image PNG valide (1 × 1 pixel). */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

class StockageEnMemoire {
  fichiers = new Map<string, { contenu: Buffer; type: string }>();
  async onModuleInit() {}
  async enregistrer(cle: string, contenu: Buffer, type: string) {
    this.fichiers.set(cle, { contenu, type });
  }
  async lire(cle: string) {
    const fichier = this.fichiers.get(cle)!;
    return {
      flux: Readable.from(fichier.contenu),
      typeContenu: fichier.type,
      taille: fichier.contenu.length,
    };
  }
}

describe('Réception des courriers (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let accueilTunis: string;
  let managerTunis: string;
  let managerCharguia: string;
  let siteTunis: string;
  let siteCharguia: string;
  let societeTunis: { id: string };
  let autreSocieteTunis: { id: string };
  let membreAutreSociete: { id: string };
  let emplacementTunis: { id: string };
  let emplacementCharguia: { id: string };
  let transporteur: { id: string };
  let courrierId: string;

  const api = () => request(app.getHttpServer());
  const jeton = async (email: string) =>
    (await api().post('/api/auth/connexion').send({ email, motDePasse: MOT_DE_PASSE }).expect(200))
      .body.accessToken as string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(StockageService)
      .useValue(new StockageEnMemoire())
      // Les emails sont testés dans notifications.e2e-spec.ts : ici, on ne les envoie pas.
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

    siteTunis = (await prisma.site.findUniqueOrThrow({ where: { code: 'TUN' } })).id;
    siteCharguia = (await prisma.site.findUniqueOrThrow({ where: { code: 'CHA' } })).id;
    societeTunis = await prisma.societe.findUniqueOrThrow({
      where: { matriculeFiscal: '1234567A/A/M/000' },
    });
    autreSocieteTunis = await prisma.societe.findUniqueOrThrow({
      where: { matriculeFiscal: '2345678B/A/M/000' },
    });
    membreAutreSociete = await prisma.membre.findFirstOrThrow({
      where: { societeId: autreSocieteTunis.id },
    });
    // Emplacement propre à ce fichier de tests : A2 se remplirait au fil des lancements (capacité 20).
    emplacementTunis = await prisma.emplacement.create({
      data: {
        siteId: siteTunis,
        code: `C${Date.now().toString(36)}`,
        libelle: 'Emplacement de test (courriers)',
        capacite: 1000,
      },
    });
    emplacementCharguia = await prisma.emplacement.findFirstOrThrow({
      where: { siteId: siteCharguia, code: 'A1' },
    });
    transporteur = await prisma.transporteur.findFirstOrThrow({ where: { nom: 'Aramex' } });
  });

  afterAll(async () => {
    // Désactivé (pas supprimé : des courriers y sont rangés). Il n'apparaît plus dans l'application.
    await prisma.emplacement.update({ where: { id: emplacementTunis.id }, data: { actif: false } });
    await app.close();
  });

  const colis = () => ({
    siteId: siteTunis,
    type: 'COLIS',
    transporteurId: transporteur.id,
    numeroTracking: 'ARX-4472-8810',
    societeId: societeTunis.id,
    emplacementId: emplacementTunis.id,
  });

  it('un réceptionniste enregistre un colis : numéro interne, statut RECU', async () => {
    const res = await api()
      .post('/api/courriers')
      .set('Authorization', `Bearer ${accueilTunis}`)
      .send(colis())
      .expect(201);
    courrierId = res.body.id;
    expect(res.body.numeroInterne).toMatch(/^TUN-\d{8}-\d{4}$/);
    expect(res.body.statut).toBe('RECU');
    expect(res.body.priorite).toBe('NORMALE');
    expect(res.body.enregistrePar.nom).toBe('Ayari');
  });

  it('deux courriers d’affilée ont des numéros qui se suivent', async () => {
    const a = await api()
      .post('/api/courriers')
      .set('Authorization', `Bearer ${accueilTunis}`)
      .send(colis())
      .expect(201);
    const b = await api()
      .post('/api/courriers')
      .set('Authorization', `Bearer ${accueilTunis}`)
      .send(colis())
      .expect(201);
    const numero = (n: string) => Number(n.slice(-4));
    expect(numero(b.body.numeroInterne)).toBe(numero(a.body.numeroInterne) + 1);
  });

  it('un recommandé sans numéro de suivi est refusé (RG-4)', async () => {
    const { numeroTracking: _, ...sansSuivi } = colis();
    const res = await api()
      .post('/api/courriers')
      .set('Authorization', `Bearer ${accueilTunis}`)
      .send({ ...sansSuivi, type: 'RECOMMANDE' })
      .expect(400);
    expect(res.body.message).toContain('recommandé');
  });

  it('un document confidentiel avec une description est refusé', async () => {
    await api()
      .post('/api/courriers')
      .set('Authorization', `Bearer ${accueilTunis}`)
      .send({ ...colis(), type: 'DOCUMENT_CONFIDENTIEL', description: 'Contrat signé' })
      .expect(400);
  });

  it('un membre d’une autre société est refusé', async () => {
    await api()
      .post('/api/courriers')
      .set('Authorization', `Bearer ${accueilTunis}`)
      .send({ ...colis(), membreId: membreAutreSociete.id })
      .expect(400);
  });

  it('un emplacement d’un autre site est refusé', async () => {
    await api()
      .post('/api/courriers')
      .set('Authorization', `Bearer ${accueilTunis}`)
      .send({ ...colis(), emplacementId: emplacementCharguia.id })
      .expect(400);
  });

  it('un réceptionniste de Tunis ne peut pas enregistrer pour La Charguia (403)', async () => {
    await api()
      .post('/api/courriers')
      .set('Authorization', `Bearer ${accueilTunis}`)
      .send({ ...colis(), siteId: siteCharguia })
      .expect(403);
  });

  it('photos : ajout puis lecture de l’image', async () => {
    const res = await api()
      .post(`/api/courriers/${courrierId}/photos`)
      .set('Authorization', `Bearer ${accueilTunis}`)
      .attach('photos', PNG, { filename: 'colis.png', contentType: 'image/png' })
      .expect(201);
    expect(res.body.photos).toHaveLength(1);

    const image = await api()
      .get(`/api/courriers/${courrierId}/photos/${res.body.photos[0].id}`)
      .set('Authorization', `Bearer ${accueilTunis}`)
      .expect(200);
    expect(image.headers['content-type']).toContain('image/png');
  });

  it('un fichier qui n’est pas une image est refusé', async () => {
    await api()
      .post(`/api/courriers/${courrierId}/photos`)
      .set('Authorization', `Bearer ${accueilTunis}`)
      .attach('photos', Buffer.from('pas une image'), {
        filename: 'note.txt',
        contentType: 'text/plain',
      })
      .expect(400);
  });

  it('un document confidentiel ne peut pas être photographié', async () => {
    const confidentiel = await api()
      .post('/api/courriers')
      .set('Authorization', `Bearer ${accueilTunis}`)
      .send({ ...colis(), type: 'DOCUMENT_CONFIDENTIEL' })
      .expect(201);
    expect(confidentiel.body.confidentialite).toBe('CONFIDENTIEL');
    await api()
      .post(`/api/courriers/${confidentiel.body.id}/photos`)
      .set('Authorization', `Bearer ${accueilTunis}`)
      .attach('photos', PNG, { filename: 'doc.png', contentType: 'image/png' })
      .expect(400);
  });

  it('le manager de La Charguia ne voit pas ce courrier de Tunis (403)', async () => {
    await api()
      .get(`/api/courriers/${courrierId}`)
      .set('Authorization', `Bearer ${managerCharguia}`)
      .expect(403);
  });

  it('validation : NOTIFIE, QR code créé, email d’arrivée envoyé', async () => {
    const res = await api()
      .post(`/api/courriers/${courrierId}/valider`)
      .set('Authorization', `Bearer ${accueilTunis}`)
      .expect(200);
    expect(res.body.statut).toBe('NOTIFIE');

    const code = await prisma.codeRetrait.findUniqueOrThrow({ where: { courrierId } });
    expect(code.token.length).toBeGreaterThanOrEqual(40);
    expect(code.utilise).toBe(false);
    const notification = await prisma.notification.findFirstOrThrow({ where: { courrierId } });
    expect(notification.type).toBe('ARRIVEE');
    // L'email part en arrière-plan : il est soit encore en cours d'envoi, soit déjà envoyé.
    expect(['EN_ATTENTE', 'ENVOYE']).toContain(notification.statutEnvoi);
  });

  it('un courrier ne peut pas être validé deux fois', async () => {
    await api()
      .post(`/api/courriers/${courrierId}/valider`)
      .set('Authorization', `Bearer ${accueilTunis}`)
      .expect(400);
  });

  it('plus de photo après la validation', async () => {
    await api()
      .post(`/api/courriers/${courrierId}/photos`)
      .set('Authorization', `Bearer ${accueilTunis}`)
      .attach('photos', PNG, { filename: 'tard.png', contentType: 'image/png' })
      .expect(400);
  });

  it('liste : recherche par numéro, filtre par statut, compteurs', async () => {
    const detail = await api()
      .get(`/api/courriers/${courrierId}`)
      .set('Authorization', `Bearer ${accueilTunis}`)
      .expect(200);
    const liste = await api()
      .get(`/api/courriers?siteId=${siteTunis}&recherche=${detail.body.numeroInterne}`)
      .set('Authorization', `Bearer ${accueilTunis}`)
      .expect(200);
    expect(liste.body.total).toBe(1);

    const notifies = await api()
      .get(`/api/courriers?siteId=${siteTunis}&statut=NOTIFIE`)
      .set('Authorization', `Bearer ${accueilTunis}`)
      .expect(200);
    expect(notifies.body.elements.every((c: { statut: string }) => c.statut === 'NOTIFIE')).toBe(
      true,
    );

    const compteurs = await api()
      .get(`/api/courriers/compteurs?siteId=${siteTunis}`)
      .set('Authorization', `Bearer ${accueilTunis}`)
      .expect(200);
    expect(compteurs.body.parStatut.NOTIFIE).toBeGreaterThanOrEqual(1);
    expect(compteurs.body.enAttente).toBeGreaterThanOrEqual(1);
  });

  it('correction de la date de réception : interdite au réceptionniste, permise au manager et tracée', async () => {
    const hier = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    await api()
      .patch(`/api/courriers/${courrierId}/date-reception`)
      .set('Authorization', `Bearer ${accueilTunis}`)
      .send({ dateReception: hier })
      .expect(403);
    await api()
      .patch(`/api/courriers/${courrierId}/date-reception`)
      .set('Authorization', `Bearer ${managerTunis}`)
      .send({ dateReception: hier })
      .expect(200);

    await new Promise((resoudre) => setTimeout(resoudre, 200));
    const entree = await prisma.journalAudit.findFirstOrThrow({
      where: { entite: 'CourrierEntrant', entiteId: courrierId, action: 'MODIFICATION' },
      orderBy: { dateHeure: 'desc' },
    });
    expect(entree.valeursAvant).toHaveProperty('dateReception');
  });
});
