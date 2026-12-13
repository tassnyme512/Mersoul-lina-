/**
 * Tests de bout en bout du retrait au comptoir (RET-01 à RET-07, US-05 à US-07, RG-5 à RG-7).
 * Prérequis : base Docker avec migrations et données de test.
 * Le serveur d'emails et le stockage S3 sont remplacés par des versions en mémoire.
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
import { MailService, type Email } from '../src/mail/mail.service.js';

const MOT_DE_PASSE = 'Mersoullina@2026';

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

class BoiteMail {
  recus: Email[] = [];
  async envoyer(email: Email) {
    this.recus.push(email);
  }
}

/** Une « signature » : une image PNG avec un trait, comme celle que produit l'écran. */
function signaturePng(): string {
  const image = new PNG({ width: 160, height: 60 });
  for (let x = 0; x < 160; x++) {
    for (let y = 0; y < 60; y++) {
      const i = (y * 160 + x) * 4;
      const trait = Math.abs(y - 30 - Math.round(15 * Math.sin(x / 9))) < 2;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = trait ? 20 : 255;
      image.data[i + 3] = 255;
    }
  }
  return `data:image/png;base64,${PNG.sync.write(image).toString('base64')}`;
}

describe('Retrait au comptoir (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const boite = new BoiteMail();
  const stockage = new StockageEnMemoire();
  let accueilTunis: string;
  let managerTunis: string;
  let managerCharguia: string;
  let siteTunis: string;
  let medianet: { id: string };
  let ifm: { id: string };
  let sarra: { id: string; email: string; prenom: string; nom: string };
  let youssef: { id: string };
  let emplacement: { id: string };
  const SIGNATURE = signaturePng();

  const api = () => request(app.getHttpServer());
  const jeton = async (email: string) =>
    (await api().post('/api/auth/connexion').send({ email, motDePasse: MOT_DE_PASSE })).body
      .accessToken as string;

  /** Enregistre et (par défaut) valide un courrier ; renvoie son id, son numéro et son QR code. */
  async function courrier(
    options: {
      societeId?: string;
      membreId?: string | null;
      confidentiel?: boolean;
      valider?: boolean;
    } = {},
  ) {
    const creation = await api()
      .post('/api/courriers')
      .set('Authorization', `Bearer ${accueilTunis}`)
      .send({
        siteId: siteTunis,
        type: options.confidentiel ? 'DOCUMENT_CONFIDENTIEL' : 'COLIS',
        societeId: options.societeId ?? medianet.id,
        membreId: options.membreId === null ? undefined : (options.membreId ?? sarra.id),
        emplacementId: emplacement.id,
      })
      .expect(201);
    const id = creation.body.id as string;
    if (options.valider !== false) {
      await api()
        .post(`/api/courriers/${id}/valider`)
        .set('Authorization', `Bearer ${accueilTunis}`)
        .expect(200);
    }
    const code = await prisma.codeRetrait.findUnique({ where: { courrierId: id } });
    return { id, numero: creation.body.numeroInterne as string, token: code?.token ?? '' };
  }

  const remise = (donnees: Record<string, unknown>) =>
    api()
      .post('/api/retraits')
      .set('Authorization', `Bearer ${accueilTunis}`)
      .send({
        typePiece: 'CIN',
        pieceDerniersCaracteres: '4821',
        signature: SIGNATURE,
        ...donnees,
      });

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

    accueilTunis = await jeton('accueil.tunis@startupvillage.tn');
    managerTunis = await jeton('manager.tunis@startupvillage.tn');
    managerCharguia = await jeton('manager.charguia@startupvillage.tn');
    siteTunis = (await prisma.site.findUniqueOrThrow({ where: { code: 'TUN' } })).id;
    medianet = await prisma.societe.findUniqueOrThrow({
      where: { matriculeFiscal: '1234567A/A/M/000' },
    });
    ifm = await prisma.societe.findUniqueOrThrow({
      where: { matriculeFiscal: '2345678B/A/M/000' },
    });
    [sarra, youssef] = await prisma.membre.findMany({
      where: { societeId: medianet.id, actif: true },
      orderBy: { prenom: 'asc' },
    });
    // Emplacement propre à ce fichier de tests (A2 se remplirait au fil des lancements).
    emplacement = await prisma.emplacement.create({
      data: {
        siteId: siteTunis,
        code: `R${Date.now().toString(36)}`,
        libelle: 'Emplacement de test (retraits)',
        capacite: 1000,
      },
    });
  });

  afterAll(async () => {
    await prisma.emplacement.update({ where: { id: emplacement.id }, data: { actif: false } });
    await app.close();
  });

  it('scan du QR code : le courrier et son emplacement (US-05)', async () => {
    const { id, token } = await courrier();
    const res = await api()
      .get(`/api/retraits/code/${token}`)
      .set('Authorization', `Bearer ${accueilTunis}`)
      .expect(200);
    expect(res.body).toMatchObject({ id, statut: 'NOTIFIE', confidentiel: false });
    expect(res.body.emplacement.code).toBeDefined();
    expect(res.body.membre.id).toBe(sarra.id);
  });

  it('QR code inconnu : 404 ; courrier pas encore validé : 409', async () => {
    await api()
      .get('/api/retraits/code/nimporte-quoi')
      .set('Authorization', `Bearer ${accueilTunis}`)
      .expect(404);
    const { numero } = await courrier({ valider: false });
    const res = await api()
      .get(`/api/retraits/numero/${numero}`)
      .set('Authorization', `Bearer ${accueilTunis}`)
      .expect(409);
    expect(res.body.message).toContain('pas encore été validé');
  });

  it('remise par le destinataire : RETIRE, QR invalidé, signature, IP, agent et email de confirmation (US-06, US-07)', async () => {
    const { id, token } = await courrier();
    const res = await remise({ courrierIds: [id], membreId: sarra.id }).expect(201);

    expect(res.body).toMatchObject({
      nomRetirant: `${sarra.prenom} ${sarra.nom}`,
      estMandataire: false,
      typePiece: 'CIN',
      pieceDerniersCaracteres: '4821',
      siteId: siteTunis,
    });
    expect(res.body.adresseIP).toBeTruthy();
    expect(res.body.agent.prenom).toBe('Rania');
    expect(res.body).not.toHaveProperty('signatureUrl');

    const enBase = await prisma.courrierEntrant.findUniqueOrThrow({
      where: { id },
      include: { codeRetrait: true },
    });
    expect(enBase.statut).toBe('RETIRE');
    expect(enBase.codeRetrait!.utilise).toBe(true);

    // La signature est conservée en image et relisible (avec les droits).
    const image = await api()
      .get(`/api/retraits/${res.body.id}/signature`)
      .set('Authorization', `Bearer ${accueilTunis}`)
      .buffer(true)
      .parse((r, fin) => {
        const morceaux: Buffer[] = [];
        r.on('data', (m: Buffer) => morceaux.push(m));
        r.on('end', () => fin(null, Buffer.concat(morceaux)));
      })
      .expect(200);
    expect((image.body as Buffer).equals(Buffer.from(SIGNATURE.split(',')[1], 'base64'))).toBe(
      true,
    );

    // RG-6 : le même QR code est refusé, avec la date du retrait.
    const rescan = await api()
      .get(`/api/retraits/code/${token}`)
      .set('Authorization', `Bearer ${accueilTunis}`)
      .expect(409);
    expect(rescan.body.message).toContain('déjà utilisé');
    expect(rescan.body.message).toContain('remis le');

    // Confirmation envoyée au destinataire.
    await new Promise((r) => setTimeout(r, 300));
    const email = boite.recus.find(
      (e) => e.a === sarra.email && e.sujet === `Retrait confirmé : ${enBase.numeroInterne}`,
    );
    expect(email).toBeDefined();
    expect(email!.html).toContain('CIN ••• 4821');
    const notification = await prisma.notification.findFirstOrThrow({
      where: { courrierId: id, type: 'CONFIRMATION_RETRAIT' },
    });
    expect(notification.statutEnvoi).toBe('ENVOYE');
  });

  it('une remise ne peut pas être faite deux fois (409)', async () => {
    const { id } = await courrier();
    await remise({ courrierIds: [id], membreId: sarra.id }).expect(201);
    await remise({ courrierIds: [id], membreId: sarra.id }).expect(409);
  });

  it('RG-5 : document confidentiel refusé à un mandataire ou à un autre membre, accepté pour le destinataire', async () => {
    const { id } = await courrier({ confidentiel: true });
    const extérieur = await remise({ courrierIds: [id], nomRetirant: 'Karim Ben Amor' }).expect(
      403,
    );
    expect(extérieur.body.message).toContain('seul le destinataire nommé');
    await remise({ courrierIds: [id], membreId: youssef.id }).expect(403);
    await remise({ courrierIds: [id], membreId: sarra.id }).expect(201);
  });

  it('RET-06 / RET-07 : plusieurs courriers, une seule signature, retirés par un mandataire', async () => {
    const pourSarra = await courrier();
    const pourYoussef = await courrier({ membreId: youssef.id });
    const pourLaSociete = await courrier({ membreId: null });

    const res = await remise({
      courrierIds: [pourSarra.id, pourYoussef.id, pourLaSociete.id],
      membreId: sarra.id,
    }).expect(201);
    // Sarra retire aussi le courrier de Youssef : elle est mandataire pour celui-là.
    expect(res.body.estMandataire).toBe(true);
    expect(res.body.courriers).toHaveLength(3);
    const statuts = await prisma.courrierEntrant.findMany({
      where: { id: { in: [pourSarra.id, pourYoussef.id, pourLaSociete.id] } },
      select: { statut: true, retraitId: true },
    });
    expect(statuts.every((c) => c.statut === 'RETIRE' && c.retraitId === res.body.id)).toBe(true);
  });

  it('mandataire extérieur nommé, pour un courrier non confidentiel', async () => {
    const { id } = await courrier();
    const res = await remise({ courrierIds: [id], nomRetirant: 'Karim Ben Amor' }).expect(201);
    expect(res.body).toMatchObject({
      nomRetirant: 'Karim Ben Amor',
      estMandataire: true,
      membre: null,
    });
  });

  it('refus : sociétés différentes, pièce mal saisie, signature absente, personne non indiquée', async () => {
    const a = await courrier();
    const b = await courrier({ societeId: ifm.id, membreId: null });
    await remise({ courrierIds: [a.id, b.id], membreId: sarra.id }).expect(400);
    await remise({ courrierIds: [a.id], membreId: sarra.id, pieceDerniersCaracteres: '48' }).expect(
      400,
    );
    await remise({ courrierIds: [a.id], membreId: sarra.id, signature: '' }).expect(400);
    await remise({ courrierIds: [a.id] }).expect(400);
    // Le courrier n'a pas bougé.
    const enBase = await prisma.courrierEntrant.findUniqueOrThrow({ where: { id: a.id } });
    expect(enBase.statut).toBe('NOTIFIE');
  });

  it('droits : seul l’accueil remet ; un manager d’un autre site ne voit pas la preuve', async () => {
    const { id } = await courrier();
    await api()
      .post('/api/retraits')
      .set('Authorization', `Bearer ${managerTunis}`)
      .send({
        courrierIds: [id],
        membreId: sarra.id,
        typePiece: 'CIN',
        pieceDerniersCaracteres: '4821',
        signature: SIGNATURE,
      })
      .expect(403);
    const res = await remise({ courrierIds: [id], membreId: sarra.id }).expect(201);
    await api()
      .get(`/api/retraits/${res.body.id}`)
      .set('Authorization', `Bearer ${managerTunis}`)
      .expect(200);
    await api()
      .get(`/api/retraits/${res.body.id}`)
      .set('Authorization', `Bearer ${managerCharguia}`)
      .expect(403);
  });

  it('RG-7 : un retrait enregistré ne peut être ni modifié ni supprimé (même directement en base)', async () => {
    const { id } = await courrier();
    const res = await remise({ courrierIds: [id], membreId: sarra.id }).expect(201);
    await expect(
      prisma.retrait.update({
        where: { id: res.body.id },
        data: { nomRetirant: 'Quelqu’un d’autre' },
      }),
    ).rejects.toThrow();
    await expect(prisma.retrait.delete({ where: { id: res.body.id } })).rejects.toThrow();
  });

  it('liste « à remettre » : le courrier validé y est, puis disparaît une fois remis', async () => {
    const { id, numero } = await courrier();
    const avant = await api()
      .get(`/api/retraits/a-remettre?siteId=${siteTunis}&recherche=${numero}`)
      .set('Authorization', `Bearer ${accueilTunis}`)
      .expect(200);
    expect(avant.body.map((c: { id: string }) => c.id)).toContain(id);

    await remise({ courrierIds: [id], membreId: sarra.id }).expect(201);
    const apres = await api()
      .get(`/api/retraits/a-remettre?siteId=${siteTunis}&recherche=${numero}`)
      .set('Authorization', `Bearer ${accueilTunis}`)
      .expect(200);
    expect(apres.body).toHaveLength(0);
  });

  it('la fiche du courrier montre son retrait', async () => {
    const { id } = await courrier();
    await remise({ courrierIds: [id], nomRetirant: 'Karim Ben Amor' }).expect(201);
    const fiche = await api()
      .get(`/api/courriers/${id}`)
      .set('Authorization', `Bearer ${accueilTunis}`)
      .expect(200);
    expect(fiche.body.statut).toBe('RETIRE');
    expect(fiche.body.retrait).toMatchObject({
      nomRetirant: 'Karim Ben Amor',
      estMandataire: true,
    });
  });
});
