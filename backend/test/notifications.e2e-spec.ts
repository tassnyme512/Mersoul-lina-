/**
 * Tests de bout en bout des notifications (NOT-01 à NOT-03, US-03, US-04) et du « mot de passe oublié ».
 * Prérequis : base Docker avec migrations et données de test.
 * Le serveur d'emails et le stockage S3 sont remplacés par des versions en mémoire :
 * on peut ainsi lire chaque email « envoyé » et décoder son QR code.
 */
import { Readable } from 'node:stream';
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import jsQRModule from 'jsqr';
import { PNG as LecteurPng } from 'pngjs';

// jsqr est publié en CommonJS : selon le chargement, la fonction est l'export lui-même ou son « default ».
const jsQR = ((jsQRModule as unknown as { default?: typeof jsQRModule }).default ??
  jsQRModule) as unknown as (
  donnees: Uint8ClampedArray,
  largeur: number,
  hauteur: number,
) => { data: string } | null;
import bcrypt from 'bcryptjs';
import { AppModule } from '../src/app.module.js';
import { configurerApp } from '../src/configurer-app.js';
import { StockageService } from '../src/stockage/stockage.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { MailService, type Email } from '../src/mail/mail.service.js';
import { NotificationsService } from '../src/notifications/notifications.service.js';

const MOT_DE_PASSE = 'Mersoullina@2026';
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

/** Faux serveur d'emails : garde les emails en mémoire, et peut simuler une panne. */
class BoiteMail {
  recus: Email[] = [];
  enPanne = false;
  async envoyer(email: Email) {
    if (this.enPanne) throw new Error('connect ECONNREFUSED 127.0.0.1:1025');
    this.recus.push(email);
  }
  pour(adresse: string) {
    return this.recus.filter((email) => email.a === adresse);
  }
}

/** Lit un QR code dans une image PNG, comme le fera l'écran de scan. */
function lireQr(image: Buffer): string | null {
  const png = LecteurPng.sync.read(image);
  return jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data ?? null;
}

describe('Notifications et mot de passe oublié (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let notifications: NotificationsService;
  const boite = new BoiteMail();
  const stockage = new StockageEnMemoire();
  let accueilTunis: string;
  let managerCharguia: string;
  let siteTunis: string;
  let medianet: { id: string; email: string };
  let membre: { id: string; email: string; prenom: string };
  let emplacement: { id: string };

  const jeton = async (email: string, motDePasse = MOT_DE_PASSE) =>
    (await request(app.getHttpServer()).post('/api/auth/connexion').send({ email, motDePasse }))
      .body.accessToken as string;

  /** Attend que l'envoi en arrière-plan soit terminé. */
  async function attendreEnvoi(courrierId: string) {
    for (let essai = 0; essai < 40; essai++) {
      const notification = await prisma.notification.findFirst({ where: { courrierId } });
      if (notification && notification.statutEnvoi !== 'EN_ATTENTE') return notification;
      await new Promise((r) => setTimeout(r, 50));
    }
    throw new Error("La notification n'a pas été traitée.");
  }

  /** Enregistre (avec une photo si demandé) puis valide un courrier. */
  async function courrierValide(
    options: {
      confidentiel?: boolean;
      photo?: boolean;
      pourSociete?: boolean;
      photoPerdue?: boolean;
    } = {},
  ) {
    const creation = await request(app.getHttpServer())
      .post('/api/courriers')
      .set('Authorization', `Bearer ${accueilTunis}`)
      .send({
        siteId: siteTunis,
        type: options.confidentiel ? 'DOCUMENT_CONFIDENTIEL' : 'COLIS',
        societeId: medianet.id,
        membreId: options.pourSociete ? undefined : membre.id,
        emplacementId: emplacement.id,
        expediteur: 'Ministère des Finances',
      })
      .expect(201);
    const id = creation.body.id as string;
    if (options.photo) {
      await request(app.getHttpServer())
        .post(`/api/courriers/${id}/photos`)
        .set('Authorization', `Bearer ${accueilTunis}`)
        .attach('photos', PNG, { filename: 'colis.png', contentType: 'image/png' })
        .expect(201);
    }
    if (options.photoPerdue) stockage.fichiers.clear();
    await request(app.getHttpServer())
      .post(`/api/courriers/${id}/valider`)
      .set('Authorization', `Bearer ${accueilTunis}`)
      .expect(200);
    return {
      id,
      numero: creation.body.numeroInterne as string,
      notification: await attendreEnvoi(id),
    };
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(StockageService)
      .useValue(stockage)
      .overrideProvider(MailService)
      .useValue(boite)
      .compile();
    app = moduleRef.createNestApplication();
    configurerApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    notifications = app.get(NotificationsService);

    accueilTunis = await jeton('accueil.tunis@startupvillage.tn');
    managerCharguia = await jeton('manager.charguia@startupvillage.tn');
    siteTunis = (await prisma.site.findUniqueOrThrow({ where: { code: 'TUN' } })).id;
    medianet = await prisma.societe.findUniqueOrThrow({
      where: { matriculeFiscal: '1234567A/A/M/000' },
    });
    membre = await prisma.membre.findFirstOrThrow({
      where: { societeId: medianet.id, actif: true },
    });
    // Emplacement propre à ce fichier de tests : A2 se remplirait au fil des lancements (capacité 20).
    emplacement = await prisma.emplacement.create({
      data: {
        siteId: siteTunis,
        code: `N${Date.now().toString(36)}`,
        libelle: 'Emplacement de test (notifications)',
        capacite: 1000,
      },
    });
  });

  afterAll(async () => {
    await prisma.emplacement.update({ where: { id: emplacement.id }, data: { actif: false } });
    await app.close();
  });

  it("validation : l'email part tout de suite, avec le site, les horaires, la photo et un QR code lisible", async () => {
    const debut = Date.now();
    const { id, numero, notification } = await courrierValide({ photo: true });

    expect(notification.statutEnvoi).toBe('ENVOYE');
    expect(notification.tentatives).toBe(1);
    expect(notification.destinataireEmail).toBe(membre.email);
    expect(Date.now() - debut).toBeLessThan(60_000); // US-03 : moins d'une minute

    const email = boite.pour(membre.email).find((e) => e.sujet.includes(numero))!;
    expect(email).toBeDefined();
    expect(email.html).toContain(`Bonjour ${membre.prenom}`);
    expect(email.html).toContain('Startup Village Tunis');
    expect(email.html).toContain('Du lundi au vendredi');
    expect(email.html).toContain('Ministère des Finances');

    const qr = email.piecesJointes!.find((p) => p.cid === 'qr-retrait')!;
    const photos = email.piecesJointes!.filter((p) => p.cid?.startsWith('photo-'));
    expect(photos).toHaveLength(1);

    // US-04 : le QR code se lit, et contient exactement le code de retrait du courrier.
    const code = await prisma.codeRetrait.findUniqueOrThrow({ where: { courrierId: id } });
    expect(lireQr(qr.contenu)).toBe(code.token);
  });

  it('document confidentiel : ni photo ni expéditeur dans l’email, avec la mention de la pièce d’identité', async () => {
    const { numero } = await courrierValide({ confidentiel: true });
    const email = boite.pour(membre.email).find((e) => e.sujet.includes(numero))!;
    expect(email.piecesJointes!.filter((p) => p.cid?.startsWith('photo-'))).toHaveLength(0);
    expect(email.html).toContain('Document confidentiel');
    expect(email.html).not.toContain('Ministère des Finances');
  });

  it('photo introuvable dans le stockage : l’email part quand même, sans la photo', async () => {
    const { numero, notification } = await courrierValide({ photo: true, photoPerdue: true });
    expect(notification.statutEnvoi).toBe('ENVOYE');
    const email = boite.pour(membre.email).find((e) => e.sujet.includes(numero))!;
    expect(email.piecesJointes!.filter((p) => p.cid?.startsWith('photo-'))).toHaveLength(0);
    expect(email.piecesJointes!.some((p) => p.cid === 'qr-retrait')).toBe(true);
  });

  it('courrier pour toute la société : email à l’adresse de la société', async () => {
    const { notification } = await courrierValide({ pourSociete: true });
    expect(notification.destinataireEmail).toBe(medianet.email);
  });

  it('serveur d’emails en panne : ECHEC enregistré, puis nouvel essai réussi par la tâche planifiée', async () => {
    boite.enPanne = true;
    const { id, notification } = await courrierValide();
    expect(notification.statutEnvoi).toBe('ECHEC');
    expect(notification.erreur).toContain('ECONNREFUSED');

    boite.enPanne = false;
    await notifications.reprendre();
    const reprise = await prisma.notification.findFirstOrThrow({ where: { courrierId: id } });
    expect(reprise.statutEnvoi).toBe('ENVOYE');
    expect(reprise.tentatives).toBe(2);
    expect(reprise.erreur).toBeNull();
  });

  it('après 3 échecs, plus de nouvel essai automatique ; « Renvoyer » relance l’envoi', async () => {
    boite.enPanne = true;
    const { id } = await courrierValide();
    await prisma.notification.updateMany({ where: { courrierId: id }, data: { tentatives: 3 } });
    boite.enPanne = false;
    await notifications.reprendre();
    const toujoursEnEchec = await prisma.notification.findFirstOrThrow({
      where: { courrierId: id },
    });
    expect(toujoursEnEchec.statutEnvoi).toBe('ECHEC');

    const res = await request(app.getHttpServer())
      .post(`/api/notifications/${toujoursEnEchec.id}/renvoyer`)
      .set('Authorization', `Bearer ${accueilTunis}`)
      .expect(200);
    expect(res.body.statutEnvoi).toBe('ENVOYE');
    expect(res.body.tentatives).toBe(1);
  });

  it('historique : liste filtrée par courrier, compteurs, et cloisonnement par site', async () => {
    const { id, notification } = await courrierValide();

    const liste = await request(app.getHttpServer())
      .get(`/api/notifications?courrierId=${id}`)
      .set('Authorization', `Bearer ${accueilTunis}`)
      .expect(200);
    expect(liste.body.total).toBe(1);
    expect(liste.body.elements[0]).toMatchObject({
      type: 'ARRIVEE',
      canal: 'EMAIL',
      statutEnvoi: 'ENVOYE',
    });
    expect(liste.body.elements[0].courrier.numeroInterne).toMatch(/^TUN-\d{8}-\d{4}$/);

    const compteurs = await request(app.getHttpServer())
      .get(`/api/notifications/compteurs?siteId=${siteTunis}`)
      .set('Authorization', `Bearer ${accueilTunis}`)
      .expect(200);
    expect(compteurs.body).toEqual({ echecs: expect.any(Number), enAttente: expect.any(Number) });

    // Le manager de La Charguia ne voit pas les notifications de Tunis.
    const autreSite = await request(app.getHttpServer())
      .get(`/api/notifications?courrierId=${id}`)
      .set('Authorization', `Bearer ${managerCharguia}`)
      .expect(200);
    expect(autreSite.body.total).toBe(0);
    await request(app.getHttpServer())
      .post(`/api/notifications/${notification.id}/renvoyer`)
      .set('Authorization', `Bearer ${managerCharguia}`)
      .expect(403);
  });

  describe('mot de passe oublié', () => {
    const email = `test.reinit.${Date.now()}@startupvillage.tn`;

    beforeAll(async () => {
      await prisma.utilisateur.create({
        data: {
          email,
          nom: 'Test',
          prenom: 'Réinit',
          role: 'RECEPTIONNISTE',
          motDePasse: await bcrypt.hash(MOT_DE_PASSE, 4),
          sites: { connect: { id: siteTunis } },
        },
      });
    });

    afterAll(async () => {
      // Pas de suppression (le journal d'audit le référence) : on désactive le compte de test.
      await prisma.utilisateur.update({ where: { email }, data: { actif: false } });
    });

    it('email inconnu : même réponse, aucun email envoyé', async () => {
      const avant = boite.recus.length;
      const res = await request(app.getHttpServer())
        .post('/api/auth/mot-de-passe-oublie')
        .send({ email: 'personne@startupvillage.tn' })
        .expect(200);
      expect(res.body.message).toContain('Si un compte existe');
      await new Promise((r) => setTimeout(r, 100));
      expect(boite.recus.length).toBe(avant);
    });

    it('le lien reçu change le mot de passe, une seule fois', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/mot-de-passe-oublie')
        .send({ email })
        .expect(200);
      await new Promise((r) => setTimeout(r, 100));
      const recu = boite.pour(email).at(-1)!;
      expect(recu.sujet).toContain('mot de passe');
      const lien = /http:\/\/\S+reinitialiser-mot-de-passe\?jeton=\S+/.exec(recu.texte)![0];
      const jetonLien = decodeURIComponent(new URL(lien).searchParams.get('jeton')!);

      await request(app.getHttpServer())
        .post('/api/auth/reinitialiser-mot-de-passe')
        .send({ jeton: jetonLien, motDePasse: 'trop-court' })
        .expect(400);
      await request(app.getHttpServer())
        .post('/api/auth/reinitialiser-mot-de-passe')
        .send({ jeton: jetonLien, motDePasse: 'Nouveau2026' })
        .expect(200);

      // Nouveau mot de passe accepté, ancien refusé.
      expect(await jeton(email, 'Nouveau2026')).toEqual(expect.any(String));
      await request(app.getHttpServer())
        .post('/api/auth/connexion')
        .send({ email, motDePasse: MOT_DE_PASSE })
        .expect(401);

      // Le même lien ne fonctionne plus.
      await request(app.getHttpServer())
        .post('/api/auth/reinitialiser-mot-de-passe')
        .send({ jeton: jetonLien, motDePasse: 'Encore2026' })
        .expect(400);

      // Rien de sensible dans le journal d'audit.
      const journal = await prisma.journalAudit.findMany({
        where: { action: { in: ['DEMANDE_REINITIALISATION', 'REINITIALISATION_MOT_DE_PASSE'] } },
        orderBy: { dateHeure: 'desc' },
        take: 4,
      });
      expect(JSON.stringify(journal)).not.toContain('Nouveau2026');
      expect(JSON.stringify(journal)).not.toContain(jetonLien);
    });
  });
});
