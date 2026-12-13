/**
 * Tests de bout en bout de la connexion et de la sécurité.
 * Prérequis : la base Docker tourne, les migrations et les données de test sont appliquées
 * (npm run db:migrate puis npm run db:seed).
 * Lancer : npm run test:e2e
 */
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configurerApp } from '../src/configurer-app.js';

const MOT_DE_PASSE = 'Mersoullina@2026';

describe('Connexion et sécurité (e2e)', () => {
  let app: INestApplication<App>;

  async function seConnecter(email: string) {
    const res = await request(app.getHttpServer())
      .post('/api/auth/connexion')
      .send({ email, motDePasse: MOT_DE_PASSE })
      .expect(200);
    return res.body as {
      accessToken: string;
      utilisateur: { sites: { id: string; code: string }[] };
    };
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configurerApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('la route health reste publique', async () => {
    await request(app.getHttpServer()).get('/api/health').expect(200);
  });

  it('une route protégée sans jeton renvoie 401', async () => {
    await request(app.getHttpServer()).get('/api/auth/moi').expect(401);
  });

  it('connexion réussie : jeton + profil avec ses sites, sans mot de passe', async () => {
    const { accessToken, utilisateur } = await seConnecter('accueil.tunis@startupvillage.tn');
    expect(accessToken).toBeTruthy();
    expect(utilisateur.sites.map((s) => s.code)).toEqual(['TUN']);
    expect(utilisateur).not.toHaveProperty('motDePasse');

    const moi = await request(app.getHttpServer())
      .get('/api/auth/moi')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    expect(moi.body.email).toBe('accueil.tunis@startupvillage.tn');
  });

  it('mauvais mot de passe : 401', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/connexion')
      .send({ email: 'accueil.tunis@startupvillage.tn', motDePasse: 'mauvais' })
      .expect(401);
  });

  it('données invalides : 400', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/connexion')
      .send({ email: 'pas-un-email', motDePasse: 'x' })
      .expect(400);
  });

  it('un réceptionniste ne peut pas consulter le journal d’audit (rôle) : 403', async () => {
    const { accessToken } = await seConnecter('accueil.tunis@startupvillage.tn');
    await request(app.getHttpServer())
      .get('/api/audit')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(403);
  });

  it('un manager voit le journal de son site mais pas celui d’un autre site : 200 puis 403', async () => {
    const tunis = await seConnecter('manager.tunis@startupvillage.tn');
    const charguia = await seConnecter('manager.charguia@startupvillage.tn');
    const siteTunis = tunis.utilisateur.sites[0].id;
    const siteCharguia = charguia.utilisateur.sites[0].id;

    await request(app.getHttpServer())
      .get(`/api/audit?siteId=${siteTunis}`)
      .set('Authorization', `Bearer ${tunis.accessToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/audit?siteId=${siteCharguia}`)
      .set('Authorization', `Bearer ${tunis.accessToken}`)
      .expect(403);
  });

  it('les connexions sont inscrites dans le journal d’audit', async () => {
    const admin = await seConnecter('admin@startupvillage.tn');
    const res = await request(app.getHttpServer())
      .get('/api/audit?entite=Utilisateur&taille=5')
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .expect(200);

    const actions = res.body.elements.map((e: { action: string }) => e.action);
    expect(actions).toContain('CONNEXION');
  });
});
