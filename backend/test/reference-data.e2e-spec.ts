/**
 * End-to-end tests of the reference data (ADM-01, US-10).
 * Prerequisites: Docker database with migrations and test data (npm run db:migrate, npm run db:seed).
 * Items created here have a name starting with "E2E" and are deactivated at the end.
 */
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/configure-app.js';

const PASSWORD = 'Mersoullina@2026';
const SUFFIX = Date.now().toString().slice(-6);

describe('Reference data (e2e)', () => {
  let app: INestApplication<App>;
  let admin: string;
  let managerTunis: string;
  let frontDeskTunis: string;
  let siteTunis: string;
  let siteCharguia: string;

  const api = () => request(app.getHttpServer());

  async function token(email: string) {
    const res = await api().post('/api/auth/login').send({ email, password: PASSWORD }).expect(200);
    return res.body.accessToken as string;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    admin = await token('admin@startupvillage.tn');
    managerTunis = await token('manager.tunis@startupvillage.tn');
    frontDeskTunis = await token('accueil.tunis@startupvillage.tn');

    const sites = await api().get('/api/sites').set('Authorization', `Bearer ${admin}`).expect(200);
    siteTunis = sites.body.find((s: { code: string }) => s.code === 'TUN').id;
    siteCharguia = sites.body.find((s: { code: string }) => s.code === 'CHA').id;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Sites', () => {
    it('the super admin sees both sites, a manager only their own', async () => {
      const all = await api().get('/api/sites').set('Authorization', `Bearer ${admin}`).expect(200);
      expect(all.body.length).toBeGreaterThanOrEqual(2);

      const own = await api()
        .get('/api/sites')
        .set('Authorization', `Bearer ${managerTunis}`)
        .expect(200);
      expect(own.body.map((s: { code: string }) => s.code)).toEqual(['TUN']);
    });

    it('a manager cannot read another site (403)', async () => {
      await api()
        .get(`/api/sites/${siteCharguia}`)
        .set('Authorization', `Bearer ${managerTunis}`)
        .expect(403);
    });

    it('the delays must increase (400)', async () => {
      await api()
        .put(`/api/sites/${siteTunis}/settings`)
        .set('Authorization', `Bearer ${admin}`)
        .send({ reminder1Delay: 7, reminder2Delay: 3, managerAlertDelay: 10, returnDelay: 15 })
        .expect(400);
    });

    it('the super admin updates the delays', async () => {
      const res = await api()
        .put(`/api/sites/${siteTunis}/settings`)
        .set('Authorization', `Bearer ${admin}`)
        .send({ reminder1Delay: 3, reminder2Delay: 7, managerAlertDelay: 10, returnDelay: 15 })
        .expect(200);
      expect(res.body.returnDelay).toBe(15);
    });

    it('a site that contains companies cannot be deleted (409)', async () => {
      await api()
        .delete(`/api/sites/${siteTunis}`)
        .set('Authorization', `Bearer ${admin}`)
        .expect(409);
    });
  });

  describe('Companies and members', () => {
    let companyId: string;

    it('a receptionist cannot create a company (403)', async () => {
      await api()
        .post('/api/companies')
        .set('Authorization', `Bearer ${frontDeskTunis}`)
        .send({
          siteId: siteTunis,
          companyName: 'E2E Interdite',
          taxId: `E2E-X-${SUFFIX}`,
          email: 'x@e2e.tn',
          contractType: 'OPEN_SPACE',
        })
        .expect(403);
    });

    it('the super admin creates a company', async () => {
      const res = await api()
        .post('/api/companies')
        .set('Authorization', `Bearer ${admin}`)
        .send({
          siteId: siteTunis,
          companyName: `E2E Société ${SUFFIX}`,
          taxId: `E2E-${SUFFIX}`,
          email: 'contact@e2e.tn',
          contractType: 'DOMICILIATION',
        })
        .expect(201);
      companyId = res.body.id;
      expect(res.body.active).toBe(true);
    });

    it('a duplicate tax id is rejected (409)', async () => {
      await api()
        .post('/api/companies')
        .set('Authorization', `Bearer ${admin}`)
        .send({
          siteId: siteTunis,
          companyName: 'E2E Doublon',
          taxId: `E2E-${SUFFIX}`,
          email: 'd@e2e.tn',
          contractType: 'OPEN_SPACE',
        })
        .expect(409);
    });

    it('an unknown field is rejected (400)', async () => {
      await api()
        .patch(`/api/companies/${companyId}`)
        .set('Authorization', `Bearer ${admin}`)
        .send({ unknownField: 'x' })
        .expect(400);
    });

    it('the search (autocomplete) finds the company on its site', async () => {
      const res = await api()
        .get(`/api/companies?search=e2e société ${SUFFIX}`)
        .set('Authorization', `Bearer ${frontDeskTunis}`)
        .expect(200);
      expect(res.body.elements.map((s: { id: string }) => s.id)).toContain(companyId);
    });

    it('the La Charguia manager cannot see this company (403)', async () => {
      const managerCharguia = await token('manager.charguia@startupvillage.tn');
      await api()
        .get(`/api/companies/${companyId}`)
        .set('Authorization', `Bearer ${managerCharguia}`)
        .expect(403);
    });

    it('the update is written to the log with the values before and after', async () => {
      await api()
        .patch(`/api/companies/${companyId}`)
        .set('Authorization', `Bearer ${admin}`)
        .send({ officeNumber: 'E2E-42' })
        .expect(200);

      // The log is written right after the response: we leave a short delay.
      await new Promise((resolve) => setTimeout(resolve, 200));
      const auditLogs = await api()
        .get(`/api/audit?entity=Company&size=10`)
        .set('Authorization', `Bearer ${admin}`)
        .expect(200);
      const entry = auditLogs.body.elements.find(
        (e: { entityId: string; action: string }) =>
          e.entityId === companyId && e.action === 'UPDATE',
      );
      expect(entry).toBeDefined();
      expect(entry.valuesBefore.officeNumber).toBeNull();
      expect(entry.valuesAfter.officeNumber).toBe('E2E-42');
      expect(entry.siteId).toBe(siteTunis);
    });

    it('a member is created, found by search, then deactivated', async () => {
      const created = await api()
        .post('/api/members')
        .set('Authorization', `Bearer ${admin}`)
        .send({
          companyId,
          lastName: 'Testeur',
          firstName: `E2E${SUFFIX}`,
          email: `membre${SUFFIX}@e2e.tn`,
        })
        .expect(201);

      const found = await api()
        .get(`/api/members?search=E2E${SUFFIX}`)
        .set('Authorization', `Bearer ${frontDeskTunis}`)
        .expect(200);
      expect(found.body.total).toBe(1);

      const disabled = await api()
        .delete(`/api/members/${created.body.id}`)
        .set('Authorization', `Bearer ${admin}`)
        .expect(200);
      expect(disabled.body.active).toBe(false);
    });

    it('"deleting" a company deactivates it and removes it from the lists', async () => {
      await api()
        .delete(`/api/companies/${companyId}`)
        .set('Authorization', `Bearer ${admin}`)
        .expect(200);
      const res = await api()
        .get(`/api/companies?search=${SUFFIX}`)
        .set('Authorization', `Bearer ${admin}`)
        .expect(200);
      expect(res.body.elements.map((s: { id: string }) => s.id)).not.toContain(companyId);
    });
  });

  describe('Users', () => {
    let userId: string;
    const email = `agent${SUFFIX}@e2e.tn`;

    it('only the super admin manages users (403 for a manager)', async () => {
      await api().get('/api/users').set('Authorization', `Bearer ${managerTunis}`).expect(403);
    });

    it('a password that is too weak is rejected (400)', async () => {
      await api()
        .post('/api/users')
        .set('Authorization', `Bearer ${admin}`)
        .send({
          lastName: 'E2E',
          firstName: 'Faible',
          email: `faible${SUFFIX}@e2e.tn`,
          password: 'abc',
          role: 'RECEPTIONIST',
          siteIds: [siteTunis],
        })
        .expect(400);
    });

    it('creating a receptionist: the response never contains the password', async () => {
      const res = await api()
        .post('/api/users')
        .set('Authorization', `Bearer ${admin}`)
        .send({
          lastName: 'E2E',
          firstName: 'Agent',
          email,
          password: 'Accueil2026',
          role: 'RECEPTIONIST',
          siteIds: [siteTunis],
        })
        .expect(201);
      userId = res.body.id;
      expect(res.body).not.toHaveProperty('password');
      expect(res.body.sites.map((s: { code: string }) => s.code)).toEqual(['TUN']);
    });

    it('the new user can sign in', async () => {
      await api().post('/api/auth/login').send({ email, password: 'Accueil2026' }).expect(200);
    });

    it('once deactivated, they can no longer sign in', async () => {
      await api()
        .delete(`/api/users/${userId}`)
        .set('Authorization', `Bearer ${admin}`)
        .expect(200);
      await api().post('/api/auth/login').send({ email, password: 'Accueil2026' }).expect(401);
    });

    it('the super admin cannot deactivate themselves (400)', async () => {
      const me = await api()
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${admin}`)
        .expect(200);
      await api()
        .delete(`/api/users/${me.body.id}`)
        .set('Authorization', `Bearer ${admin}`)
        .expect(400);
    });
  });

  describe('Locations and carriers', () => {
    it('a receptionist sees the locations of their site with their occupancy', async () => {
      const res = await api()
        .get('/api/locations')
        .set('Authorization', `Bearer ${frontDeskTunis}`)
        .expect(200);
      expect(res.body.length).toBeGreaterThan(0);
      expect(res.body.every((e: { siteId: string }) => e.siteId === siteTunis)).toBe(true);
      expect(res.body[0]).toHaveProperty('occupancy');
    });

    it('a duplicate location code within the same site is rejected (409)', async () => {
      await api()
        .post('/api/locations')
        .set('Authorization', `Bearer ${admin}`)
        .send({ siteId: siteTunis, code: 'A1', label: 'Doublon', capacity: 5 })
        .expect(409);
    });

    it('carriers are visible to every signed-in user', async () => {
      const res = await api()
        .get('/api/carriers')
        .set('Authorization', `Bearer ${frontDeskTunis}`)
        .expect(200);
      expect(res.body.length).toBeGreaterThanOrEqual(4);
    });

    it('an invalid tracking URL is rejected (400)', async () => {
      await api()
        .post('/api/carriers')
        .set('Authorization', `Bearer ${admin}`)
        .send({ name: `E2E Transport ${SUFFIX}`, trackingUrl: 'pas-une-url' })
        .expect(400);
    });
  });
});
