/**
 * Tests de bout en bout des référentiels (ADM-01, US-10).
 * Prérequis : base Docker avec migrations et données de test (npm run db:migrate, npm run db:seed).
 * Les éléments créés ici ont un nom qui commence par « E2E » et sont désactivés à la fin.
 */
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configurerApp } from '../src/configurer-app.js';

const MOT_DE_PASSE = 'Mersoullina@2026';
const SUFFIXE = Date.now().toString().slice(-6);

describe('Référentiels (e2e)', () => {
  let app: INestApplication<App>;
  let admin: string;
  let managerTunis: string;
  let accueilTunis: string;
  let siteTunis: string;
  let siteCharguia: string;

  const api = () => request(app.getHttpServer());

  async function jeton(email: string) {
    const res = await api()
      .post('/api/auth/connexion')
      .send({ email, motDePasse: MOT_DE_PASSE })
      .expect(200);
    return res.body.accessToken as string;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configurerApp(app);
    await app.init();

    admin = await jeton('admin@startupvillage.tn');
    managerTunis = await jeton('manager.tunis@startupvillage.tn');
    accueilTunis = await jeton('accueil.tunis@startupvillage.tn');

    const sites = await api().get('/api/sites').set('Authorization', `Bearer ${admin}`).expect(200);
    siteTunis = sites.body.find((s: { code: string }) => s.code === 'TUN').id;
    siteCharguia = sites.body.find((s: { code: string }) => s.code === 'CHA').id;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Sites', () => {
    it('le super admin voit les 2 sites, un manager seulement le sien', async () => {
      const tous = await api()
        .get('/api/sites')
        .set('Authorization', `Bearer ${admin}`)
        .expect(200);
      expect(tous.body.length).toBeGreaterThanOrEqual(2);

      const siens = await api()
        .get('/api/sites')
        .set('Authorization', `Bearer ${managerTunis}`)
        .expect(200);
      expect(siens.body.map((s: { code: string }) => s.code)).toEqual(['TUN']);
    });

    it('un manager ne peut pas lire un autre site (403)', async () => {
      await api()
        .get(`/api/sites/${siteCharguia}`)
        .set('Authorization', `Bearer ${managerTunis}`)
        .expect(403);
    });

    it('les délais doivent être croissants (400)', async () => {
      await api()
        .put(`/api/sites/${siteTunis}/parametres`)
        .set('Authorization', `Bearer ${admin}`)
        .send({ delaiRelance1: 7, delaiRelance2: 3, delaiAlerteManager: 10, delaiRetour: 15 })
        .expect(400);
    });

    it('le super admin modifie les délais', async () => {
      const res = await api()
        .put(`/api/sites/${siteTunis}/parametres`)
        .set('Authorization', `Bearer ${admin}`)
        .send({ delaiRelance1: 3, delaiRelance2: 7, delaiAlerteManager: 10, delaiRetour: 15 })
        .expect(200);
      expect(res.body.delaiRetour).toBe(15);
    });

    it('un site qui contient des sociétés ne peut pas être supprimé (409)', async () => {
      await api()
        .delete(`/api/sites/${siteTunis}`)
        .set('Authorization', `Bearer ${admin}`)
        .expect(409);
    });
  });

  describe('Sociétés et membres', () => {
    let societeId: string;

    it('un réceptionniste ne peut pas créer de société (403)', async () => {
      await api()
        .post('/api/societes')
        .set('Authorization', `Bearer ${accueilTunis}`)
        .send({
          siteId: siteTunis,
          raisonSociale: 'E2E Interdite',
          matriculeFiscal: `E2E-X-${SUFFIXE}`,
          email: 'x@e2e.tn',
          typeContrat: 'OPEN_SPACE',
        })
        .expect(403);
    });

    it('le super admin crée une société', async () => {
      const res = await api()
        .post('/api/societes')
        .set('Authorization', `Bearer ${admin}`)
        .send({
          siteId: siteTunis,
          raisonSociale: `E2E Société ${SUFFIXE}`,
          matriculeFiscal: `E2E-${SUFFIXE}`,
          email: 'contact@e2e.tn',
          typeContrat: 'DOMICILIATION',
        })
        .expect(201);
      societeId = res.body.id;
      expect(res.body.actif).toBe(true);
    });

    it('un matricule fiscal en double est refusé (409)', async () => {
      await api()
        .post('/api/societes')
        .set('Authorization', `Bearer ${admin}`)
        .send({
          siteId: siteTunis,
          raisonSociale: 'E2E Doublon',
          matriculeFiscal: `E2E-${SUFFIXE}`,
          email: 'd@e2e.tn',
          typeContrat: 'OPEN_SPACE',
        })
        .expect(409);
    });

    it('un champ inconnu est refusé (400)', async () => {
      await api()
        .patch(`/api/societes/${societeId}`)
        .set('Authorization', `Bearer ${admin}`)
        .send({ champInconnu: 'x' })
        .expect(400);
    });

    it('la recherche (autocomplétion) trouve la société sur son site', async () => {
      const res = await api()
        .get(`/api/societes?recherche=e2e société ${SUFFIXE}`)
        .set('Authorization', `Bearer ${accueilTunis}`)
        .expect(200);
      expect(res.body.elements.map((s: { id: string }) => s.id)).toContain(societeId);
    });

    it('le manager de La Charguia ne voit pas cette société (403)', async () => {
      const managerCharguia = await jeton('manager.charguia@startupvillage.tn');
      await api()
        .get(`/api/societes/${societeId}`)
        .set('Authorization', `Bearer ${managerCharguia}`)
        .expect(403);
    });

    it('la modification est inscrite au journal avec les valeurs avant et après', async () => {
      await api()
        .patch(`/api/societes/${societeId}`)
        .set('Authorization', `Bearer ${admin}`)
        .send({ numeroBureau: 'E2E-42' })
        .expect(200);

      // L'écriture du journal se fait juste après la réponse : on laisse un court délai.
      await new Promise((resoudre) => setTimeout(resoudre, 200));
      const journal = await api()
        .get(`/api/audit?entite=Societe&taille=10`)
        .set('Authorization', `Bearer ${admin}`)
        .expect(200);
      const entree = journal.body.elements.find(
        (e: { entiteId: string; action: string }) =>
          e.entiteId === societeId && e.action === 'MODIFICATION',
      );
      expect(entree).toBeDefined();
      expect(entree.valeursAvant.numeroBureau).toBeNull();
      expect(entree.valeursApres.numeroBureau).toBe('E2E-42');
      expect(entree.siteId).toBe(siteTunis);
    });

    it('un membre est créé, trouvé par recherche, puis désactivé', async () => {
      const cree = await api()
        .post('/api/membres')
        .set('Authorization', `Bearer ${admin}`)
        .send({
          societeId,
          nom: 'Testeur',
          prenom: `E2E${SUFFIXE}`,
          email: `membre${SUFFIXE}@e2e.tn`,
        })
        .expect(201);

      const trouve = await api()
        .get(`/api/membres?recherche=E2E${SUFFIXE}`)
        .set('Authorization', `Bearer ${accueilTunis}`)
        .expect(200);
      expect(trouve.body.total).toBe(1);

      const desactive = await api()
        .delete(`/api/membres/${cree.body.id}`)
        .set('Authorization', `Bearer ${admin}`)
        .expect(200);
      expect(desactive.body.actif).toBe(false);
    });

    it('« supprimer » une société la désactive et la retire des listes', async () => {
      await api()
        .delete(`/api/societes/${societeId}`)
        .set('Authorization', `Bearer ${admin}`)
        .expect(200);
      const res = await api()
        .get(`/api/societes?recherche=${SUFFIXE}`)
        .set('Authorization', `Bearer ${admin}`)
        .expect(200);
      expect(res.body.elements.map((s: { id: string }) => s.id)).not.toContain(societeId);
    });
  });

  describe('Utilisateurs', () => {
    let utilisateurId: string;
    const email = `agent${SUFFIXE}@e2e.tn`;

    it('seul le super admin gère les utilisateurs (403 pour un manager)', async () => {
      await api()
        .get('/api/utilisateurs')
        .set('Authorization', `Bearer ${managerTunis}`)
        .expect(403);
    });

    it('un mot de passe trop faible est refusé (400)', async () => {
      await api()
        .post('/api/utilisateurs')
        .set('Authorization', `Bearer ${admin}`)
        .send({
          nom: 'E2E',
          prenom: 'Faible',
          email: `faible${SUFFIXE}@e2e.tn`,
          motDePasse: 'abc',
          role: 'RECEPTIONNISTE',
          siteIds: [siteTunis],
        })
        .expect(400);
    });

    it('création d’un réceptionniste : la réponse ne contient jamais le mot de passe', async () => {
      const res = await api()
        .post('/api/utilisateurs')
        .set('Authorization', `Bearer ${admin}`)
        .send({
          nom: 'E2E',
          prenom: 'Agent',
          email,
          motDePasse: 'Accueil2026',
          role: 'RECEPTIONNISTE',
          siteIds: [siteTunis],
        })
        .expect(201);
      utilisateurId = res.body.id;
      expect(res.body).not.toHaveProperty('motDePasse');
      expect(res.body.sites.map((s: { code: string }) => s.code)).toEqual(['TUN']);
    });

    it('le nouvel utilisateur peut se connecter', async () => {
      await api()
        .post('/api/auth/connexion')
        .send({ email, motDePasse: 'Accueil2026' })
        .expect(200);
    });

    it('une fois désactivé, il ne peut plus se connecter', async () => {
      await api()
        .delete(`/api/utilisateurs/${utilisateurId}`)
        .set('Authorization', `Bearer ${admin}`)
        .expect(200);
      await api()
        .post('/api/auth/connexion')
        .send({ email, motDePasse: 'Accueil2026' })
        .expect(401);
    });

    it('le super admin ne peut pas se désactiver lui-même (400)', async () => {
      const moi = await api()
        .get('/api/auth/moi')
        .set('Authorization', `Bearer ${admin}`)
        .expect(200);
      await api()
        .delete(`/api/utilisateurs/${moi.body.id}`)
        .set('Authorization', `Bearer ${admin}`)
        .expect(400);
    });
  });

  describe('Emplacements et transporteurs', () => {
    it('un réceptionniste voit les emplacements de son site avec leur occupation', async () => {
      const res = await api()
        .get('/api/emplacements')
        .set('Authorization', `Bearer ${accueilTunis}`)
        .expect(200);
      expect(res.body.length).toBeGreaterThan(0);
      expect(res.body.every((e: { siteId: string }) => e.siteId === siteTunis)).toBe(true);
      expect(res.body[0]).toHaveProperty('occupation');
    });

    it('un code d’emplacement en double dans le même site est refusé (409)', async () => {
      await api()
        .post('/api/emplacements')
        .set('Authorization', `Bearer ${admin}`)
        .send({ siteId: siteTunis, code: 'A1', libelle: 'Doublon', capacite: 5 })
        .expect(409);
    });

    it('les transporteurs sont visibles par tous les connectés', async () => {
      const res = await api()
        .get('/api/transporteurs')
        .set('Authorization', `Bearer ${accueilTunis}`)
        .expect(200);
      expect(res.body.length).toBeGreaterThanOrEqual(4);
    });

    it('une URL de suivi invalide est refusée (400)', async () => {
      await api()
        .post('/api/transporteurs')
        .set('Authorization', `Bearer ${admin}`)
        .send({ nom: `E2E Transport ${SUFFIXE}`, urlSuivi: 'pas-une-url' })
        .expect(400);
    });
  });
});
