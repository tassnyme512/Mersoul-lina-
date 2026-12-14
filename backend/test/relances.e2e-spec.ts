/**
 * Tests de bout en bout des relances (REL-01 à REL-05, US-08, RG-2, RG-3).
 * Pour « vieillir » un courrier, on recule sa date de réception directement en base.
 * Le serveur d'emails et le stockage S3 sont remplacés par des versions en mémoire.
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
import { MailService, type Email } from '../src/mail/mail.service.js';

const MOT_DE_PASSE = 'Mersoullina@2026';
const JOUR = 24 * 60 * 60 * 1000;

class StockageEnMemoire {
  async onModuleInit() {}
  async enregistrer() {}
  async lire() {
    return { flux: Readable.from(Buffer.alloc(0)), typeContenu: 'image/png', taille: 0 };
  }
}

class BoiteMail {
  recus: Email[] = [];
  async envoyer(email: Email) {
    this.recus.push(email);
  }
}

describe('Relances automatiques (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const boite = new BoiteMail();
  let accueilTunis: string;
  let accueilCharguia: string;
  let managerTunis: string;
  let managerCharguia: string;
  let siteTunis: string;
  let siteCharguia: string;
  let medianet: { id: string; email: string };
  let sarra: { id: string; email: string };
  let keef: { id: string };
  let emplacementTunis: { id: string };
  let emplacementCharguia: { id: string };

  const api = () => request(app.getHttpServer());
  const jeton = async (email: string) =>
    (await api().post('/api/auth/connexion').send({ email, motDePasse: MOT_DE_PASSE })).body
      .accessToken as string;
  const attendre = (ms = 300) => new Promise((r) => setTimeout(r, ms));

  /** Courrier validé, reçu il y a `jours` jours. */
  async function courrierAge(
    jours: number,
    options: { charguia?: boolean; pourSociete?: boolean } = {},
  ) {
    const charguia = options.charguia ?? false;
    const creation = await api()
      .post('/api/courriers')
      .set('Authorization', `Bearer ${charguia ? accueilCharguia : accueilTunis}`)
      .send({
        siteId: charguia ? siteCharguia : siteTunis,
        type: 'COLIS',
        societeId: charguia ? keef.id : medianet.id,
        membreId: charguia || options.pourSociete ? undefined : sarra.id,
        emplacementId: charguia ? emplacementCharguia.id : emplacementTunis.id,
      })
      .expect(201);
    const id = creation.body.id as string;
    await api()
      .post(`/api/courriers/${id}/valider`)
      .set('Authorization', `Bearer ${charguia ? accueilCharguia : accueilTunis}`)
      .expect(200);
    await prisma.courrierEntrant.update({
      where: { id },
      data: { dateReception: new Date(Date.now() - jours * JOUR) },
    });
    await attendre(100); // l'email d'arrivée part en arrière-plan
    return { id, numero: creation.body.numeroInterne as string };
  }

  const executer = (site: string, qui = managerTunis) =>
    api()
      .post(`/api/relances/executer?siteId=${site}`)
      .set('Authorization', `Bearer ${qui}`)
      .expect(200);

  const typesDe = async (courrierId: string) =>
    (
      await prisma.notification.findMany({ where: { courrierId }, orderBy: { dateEnvoi: 'asc' } })
    ).map((n) => n.type);
  const statutDe = async (courrierId: string) =>
    (await prisma.courrierEntrant.findUniqueOrThrow({ where: { id: courrierId } })).statut;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(StockageService)
      .useValue(new StockageEnMemoire())
      .overrideProvider(MailService)
      .useValue(boite)
      .compile();
    app = moduleRef.createNestApplication();
    configurerApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    accueilTunis = await jeton('accueil.tunis@startupvillage.tn');
    accueilCharguia = await jeton('accueil.charguia@startupvillage.tn');
    managerTunis = await jeton('manager.tunis@startupvillage.tn');
    managerCharguia = await jeton('manager.charguia@startupvillage.tn');
    siteTunis = (await prisma.site.findUniqueOrThrow({ where: { code: 'TUN' } })).id;
    siteCharguia = (await prisma.site.findUniqueOrThrow({ where: { code: 'CHA' } })).id;
    medianet = await prisma.societe.findUniqueOrThrow({
      where: { matriculeFiscal: '1234567A/A/M/000' },
    });
    keef = await prisma.societe.findUniqueOrThrow({
      where: { matriculeFiscal: '4567890D/A/M/000' },
    });
    sarra = await prisma.membre.findFirstOrThrow({
      where: { societeId: medianet.id, prenom: 'Sarra', actif: true },
    });
    const suffixe = Date.now().toString(36);
    emplacementTunis = await prisma.emplacement.create({
      data: { siteId: siteTunis, code: `L${suffixe}`, libelle: 'Test relances', capacite: 1000 },
    });
    emplacementCharguia = await prisma.emplacement.create({
      data: { siteId: siteCharguia, code: `L${suffixe}`, libelle: 'Test relances', capacite: 1000 },
    });
  });

  afterAll(async () => {
    await prisma.emplacement.updateMany({
      where: { id: { in: [emplacementTunis.id, emplacementCharguia.id] } },
      data: { actif: false },
    });
    // Délais de La Charguia remis par défaut (modifiés dans un test).
    await prisma.parametreSite.update({
      where: { siteId: siteCharguia },
      data: { delaiRelance1: 3, delaiRelance2: 7, delaiAlerteManager: 10, delaiRetour: 15 },
    });
    await app.close();
  });

  it('J+3 : première relance au destinataire, une seule fois (REL-02)', async () => {
    const { id, numero } = await courrierAge(3);
    await executer(siteTunis);
    expect(await typesDe(id)).toEqual(['ARRIVEE', 'RELANCE_1']);
    expect(await statutDe(id)).toBe('RELANCE');

    await attendre();
    const email = boite.recus.find(
      (e) => e.a === sarra.email && e.sujet.includes(numero) && e.sujet.startsWith('Rappel'),
    );
    expect(email).toBeDefined();
    expect(email!.sujet).toContain('depuis 3 jours');
    expect(email!.piecesJointes!.some((p) => p.cid === 'qr-retrait')).toBe(true);

    // Une deuxième exécution le même jour n'envoie rien de plus.
    await executer(siteTunis);
    expect(await typesDe(id)).toEqual(['ARRIVEE', 'RELANCE_1']);
  });

  it('J+2 : rien (pas encore de relance)', async () => {
    const { id } = await courrierAge(2);
    await executer(siteTunis);
    expect(await typesDe(id)).toEqual(['ARRIVEE']);
    expect(await statutDe(id)).toBe('NOTIFIE');
  });

  it('J+8 sans relance (tâche arrêtée quelques jours) : seulement la 2e relance, pas deux emails', async () => {
    const { id, numero } = await courrierAge(8);
    await executer(siteTunis);
    expect(await typesDe(id)).toEqual(['ARRIVEE', 'RELANCE_2']);
    await attendre();
    const email = boite.recus.find(
      (e) => e.sujet.includes(numero) && e.sujet.startsWith('Dernier rappel'),
    );
    expect(email!.html).toContain("retourné à l'expéditeur");
  });

  it('J+10 : alerte aux managers du site, en plus de la relance (REL-03)', async () => {
    const { id, numero } = await courrierAge(10);
    await executer(siteTunis);
    const notifications = await prisma.notification.findMany({
      where: { courrierId: id, type: 'ALERTE_MANAGER' },
    });
    expect(notifications.map((n) => n.destinataireEmail)).toContain(
      'manager.tunis@startupvillage.tn',
    );
    await attendre();
    const alerte = boite.recus.find(
      (e) =>
        e.a === 'manager.tunis@startupvillage.tn' &&
        e.sujet === `Alerte : ${numero} non retiré depuis 10 jours`,
    );
    expect(alerte).toBeDefined();
    expect(alerte!.html).toContain('/relances');
  });

  it('J+15 : proposé au retour, puis « Garder 5 jours », puis « Valider le retour » (REL-04)', async () => {
    const { id } = await courrierAge(15);
    await executer(siteTunis);
    expect(await statutDe(id)).toBe('A_RETOURNER');

    const retours = await api()
      .get(`/api/relances/retours?siteId=${siteTunis}`)
      .set('Authorization', `Bearer ${managerTunis}`)
      .expect(200);
    const ligne = retours.body.find((c: { id: string }) => c.id === id);
    expect(ligne).toMatchObject({ jours: 15, statut: 'A_RETOURNER' });

    // Garder 5 jours de plus : redevient « relancé », et la tâche ne le repropose pas tout de suite.
    const report = await api()
      .post(`/api/relances/courriers/${id}/reporter`)
      .set('Authorization', `Bearer ${managerTunis}`)
      .send({ jours: 5 })
      .expect(200);
    expect(report.body.statut).toBe('RELANCE');
    await executer(siteTunis);
    expect(await statutDe(id)).toBe('RELANCE');

    // Le délai de report est passé : retour reproposé.
    await prisma.courrierEntrant.update({
      where: { id },
      data: { retourReporteAu: new Date(Date.now() - JOUR) },
    });
    await executer(siteTunis);
    expect(await statutDe(id)).toBe('A_RETOURNER');

    await api()
      .post(`/api/relances/courriers/${id}/valider-retour`)
      .set('Authorization', `Bearer ${managerTunis}`)
      .expect(200);
    expect(await statutDe(id)).toBe('RETOURNE');
    const code = await prisma.codeRetrait.findUniqueOrThrow({ where: { courrierId: id } });
    expect(code.utilise).toBe(true);

    // Tracé dans le journal, avec l'ancien statut (RG-2).
    const journal = await prisma.journalAudit.findFirst({
      where: { entiteId: id, action: 'VALIDATION_RETOUR' },
      orderBy: { dateHeure: 'desc' },
    });
    expect(journal?.valeursAvant).toMatchObject({ statut: 'A_RETOURNER' });
  });

  it('RG-3 : un courrier retiré ne reçoit plus rien', async () => {
    const { id } = await courrierAge(9);
    await prisma.courrierEntrant.update({ where: { id }, data: { statut: 'RETIRE' } });
    await executer(siteTunis);
    expect(await typesDe(id)).toEqual(['ARRIVEE']);
  });

  it('courrier pour toute la société : la relance va à l’email de la société', async () => {
    const { id } = await courrierAge(3, { pourSociete: true });
    await executer(siteTunis);
    const relance = await prisma.notification.findFirstOrThrow({
      where: { courrierId: id, type: 'RELANCE_1' },
    });
    expect(relance.destinataireEmail).toBe(medianet.email);
  });

  it('REL-05 : chaque site a ses propres délais', async () => {
    await prisma.parametreSite.update({
      where: { siteId: siteCharguia },
      data: { delaiRelance1: 1, delaiRelance2: 2, delaiAlerteManager: 3, delaiRetour: 4 },
    });
    const { id } = await courrierAge(1, { charguia: true });
    await executer(siteCharguia, managerCharguia);
    expect(await typesDe(id)).toEqual(['ARRIVEE', 'RELANCE_1']);

    // Le même âge à Tunis (délai 3 jours) : rien.
    const tunis = await courrierAge(1);
    await executer(siteTunis);
    expect(await typesDe(tunis.id)).toEqual(['ARRIVEE']);
  });

  it('synthèse : étapes, dernière exécution et délais du site', async () => {
    await courrierAge(3);
    const execution = await executer(siteTunis);
    const [bilan] = execution.body as { relances1: number; relances2: number; alertes: number }[];
    const res = await api()
      .get(`/api/relances/synthese?siteId=${siteTunis}`)
      .set('Authorization', `Bearer ${managerTunis}`)
      .expect(200);
    expect(res.body.etapes.relance1).toBeGreaterThanOrEqual(1);
    // La dernière exécution additionne ce passage uniquement, pas les précédents.
    expect(res.body.derniereExecution).toMatchObject({
      manuelle: true,
      relances: bilan.relances1 + bilan.relances2,
      alertes: bilan.alertes,
    });
    expect(res.body.delais).toEqual({
      delaiRelance1: 3,
      delaiRelance2: 7,
      delaiAlerteManager: 10,
      delaiRetour: 15,
    });
    expect(new Date(res.body.prochaineExecution).getUTCHours()).toBe(5); // 06:00 à Tunis

    const enCours = await api()
      .get(`/api/relances/en-cours?siteId=${siteTunis}`)
      .set('Authorization', `Bearer ${managerTunis}`)
      .expect(200);
    const ligne = enCours.body.find((c: { etape: string }) => c.etape === 'RELANCE_1');
    expect(ligne.prochaineEtape.libelle).toBe('J+7');
  });

  it('« Relancer » : rappel immédiat, le courrier passe « relancé »', async () => {
    const { id, numero } = await courrierAge(1);
    await api()
      .post(`/api/relances/courriers/${id}/relancer`)
      .set('Authorization', `Bearer ${managerTunis}`)
      .expect(200);
    expect(await statutDe(id)).toBe('RELANCE');
    expect(boite.recus.some((e) => e.sujet.includes(numero) && e.sujet.startsWith('Rappel'))).toBe(
      true,
    );
  });

  it('droits : pas pour l’accueil ; un manager ne touche pas aux courriers d’un autre site', async () => {
    await api()
      .get('/api/relances/synthese')
      .set('Authorization', `Bearer ${accueilTunis}`)
      .expect(403);
    const { id } = await courrierAge(15);
    await executer(siteTunis);
    await api()
      .post(`/api/relances/courriers/${id}/valider-retour`)
      .set('Authorization', `Bearer ${managerCharguia}`)
      .expect(403);
    await api()
      .post(`/api/relances/executer?siteId=${siteTunis}`)
      .set('Authorization', `Bearer ${managerCharguia}`)
      .expect(403);
  });
});
