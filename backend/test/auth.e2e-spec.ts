/**
 * End-to-end tests of login and security.
 * Prerequisites: the Docker database is running, migrations and test data are applied
 * (npm run db:migrate then npm run db:seed).
 * Run: npm run test:e2e
 */
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/configure-app.js';

const PASSWORD = 'Mersoullina@2026';

describe('Login and security (e2e)', () => {
  let app: INestApplication<App>;

  async function logIn(email: string) {
    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password: PASSWORD })
      .expect(200);
    return res.body as {
      accessToken: string;
      user: { sites: { id: string; code: string }[] };
    };
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('the health route stays public', async () => {
    await request(app.getHttpServer()).get('/api/health').expect(200);
  });

  it('a protected route without a token returns 401', async () => {
    await request(app.getHttpServer()).get('/api/auth/me').expect(401);
  });

  it('successful login: token + profile with its sites, without the password', async () => {
    const { accessToken, user } = await logIn('accueil.tunis@startupvillage.tn');
    expect(accessToken).toBeTruthy();
    expect(user.sites.map((s) => s.code)).toEqual(['TUN']);
    expect(user).not.toHaveProperty('password');

    const me = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    expect(me.body.email).toBe('accueil.tunis@startupvillage.tn');
  });

  it('wrong password: 401', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'accueil.tunis@startupvillage.tn', password: 'mauvais' })
      .expect(401);
  });

  it('invalid data: 400', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'pas-un-email', password: 'x' })
      .expect(400);
  });

  it('a receptionist cannot view the audit log (role): 403', async () => {
    const { accessToken } = await logIn('accueil.tunis@startupvillage.tn');
    await request(app.getHttpServer())
      .get('/api/audit')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(403);
  });

  it('a manager sees the log of their site but not that of another site: 200 then 403', async () => {
    const tunis = await logIn('manager.tunis@startupvillage.tn');
    const charguia = await logIn('manager.charguia@startupvillage.tn');
    const siteTunis = tunis.user.sites[0].id;
    const siteCharguia = charguia.user.sites[0].id;

    await request(app.getHttpServer())
      .get(`/api/audit?siteId=${siteTunis}`)
      .set('Authorization', `Bearer ${tunis.accessToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/audit?siteId=${siteCharguia}`)
      .set('Authorization', `Bearer ${tunis.accessToken}`)
      .expect(403);
  });

  it('logins are written to the audit log', async () => {
    const admin = await logIn('admin@startupvillage.tn');
    const res = await request(app.getHttpServer())
      .get('/api/audit?entity=User&size=5')
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .expect(200);

    const actions = res.body.elements.map((e: { action: string }) => e.action);
    expect(actions).toContain('LOGIN');
  });
});
