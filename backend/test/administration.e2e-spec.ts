/**
 * End-to-end tests of the administration screens (ADM-01, ADM-02, REL-05):
 * counters of the lists, company created with its members, invitation of a new account,
 * audit log filters and the "My account" screen.
 * Prerequisites: database with migrations and test data (npm run db:migrate, npm run db:seed).
 * Items created here have a name starting with "E2E" and are deactivated at the end.
 */
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/configure-app.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { MailService, type Email } from '../src/mail/mail.service.js';

const PASSWORD = 'Mersoullina@2026';
const SUFFIX = Date.now().toString().slice(-6);

/** Fake email server: keeps the emails in memory. */
class Mailbox {
  received: Email[] = [];
  async send(email: Email) {
    this.received.push(email);
  }
}

describe('Administration (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const box = new Mailbox();
  let admin: string;
  let managerTunis: string;
  let frontDeskTunis: string;
  let siteTunis: string;
  const created = { companyId: '', userId: '', frontDeskUserId: '' };

  const api = () => request(app.getHttpServer());

  async function token(email: string, password = PASSWORD) {
    const res = await api().post('/api/auth/login').send({ email, password }).expect(200);
    return res.body.accessToken as string;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailService)
      .useValue(box)
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    admin = await token('admin@startupvillage.tn');
    managerTunis = await token('manager.tunis@startupvillage.tn');
    frontDeskTunis = await token('accueil.tunis@startupvillage.tn');

    const sites = await api().get('/api/sites').set('Authorization', `Bearer ${admin}`).expect(200);
    siteTunis = sites.body.find((s: { code: string }) => s.code === 'TUN').id;
  });

  afterAll(async () => {
    if (created.companyId) {
      await prisma.member.updateMany({
        where: { companyId: created.companyId },
        data: { active: false },
      });
      await prisma.company.update({ where: { id: created.companyId }, data: { active: false } });
    }
    if (created.userId) {
      await prisma.user.update({ where: { id: created.userId }, data: { active: false } });
    }
    await app.close();
  });

  describe('List counters', () => {
    it('sites come with their numbers of companies, locations and accounts', async () => {
      const res = await api().get('/api/sites').set('Authorization', `Bearer ${admin}`).expect(200);
      const tunis = res.body.find((s: { id: string }) => s.id === siteTunis);
      expect(tunis.companyCount).toBeGreaterThan(0);
      expect(tunis.locationCount).toBeGreaterThan(0);
      expect(tunis.userCount).toBeGreaterThan(0);
    });

    it('companies come with their number of members and of mails waiting', async () => {
      const res = await api()
        .get(`/api/companies?siteId=${siteTunis}&size=50`)
        .set('Authorization', `Bearer ${admin}`)
        .expect(200);
      expect(res.body.elements[0]).toHaveProperty('memberCount');
      expect(res.body.elements[0]).toHaveProperty('pendingCount');
      const total = res.body.elements.reduce(
        (sum: number, c: { pendingCount: number }) => sum + c.pendingCount,
        0,
      );
      expect(total).toBeGreaterThan(0);
    });

    it('carriers: ?all=true also lists the deactivated ones, with the mails of the last 30 days', async () => {
      const carrier = await api()
        .post('/api/carriers')
        .set('Authorization', `Bearer ${admin}`)
        .send({ name: `E2E Transporteur ${SUFFIX}` })
        .expect(201);
      await api()
        .delete(`/api/carriers/${carrier.body.id}`)
        .set('Authorization', `Bearer ${admin}`)
        .expect(200);

      const active = await api().get('/api/carriers').set('Authorization', `Bearer ${admin}`);
      expect(active.body.some((c: { id: string }) => c.id === carrier.body.id)).toBe(false);

      const all = await api()
        .get('/api/carriers?all=true')
        .set('Authorization', `Bearer ${admin}`)
        .expect(200);
      const found = all.body.find((c: { id: string }) => c.id === carrier.body.id);
      expect(found).toMatchObject({ active: false, recentMailCount: 0 });
    });

    it('users come with the date of their last login', async () => {
      const res = await api()
        .get('/api/users?size=50')
        .set('Authorization', `Bearer ${admin}`)
        .expect(200);
      const me = res.body.elements.find(
        (u: { email: string }) => u.email === 'admin@startupvillage.tn',
      );
      expect(me.lastLoginAt).not.toBeNull();
      expect(me).not.toHaveProperty('password');
    });
  });

  describe('New site', () => {
    it('super administrators are attached to a new site, and it can be removed while empty', async () => {
      const letters = SUFFIX.replace(/\d/g, (d) => 'ABCDEFGHIJ'[Number(d)]);
      const res = await api()
        .post('/api/sites')
        .set('Authorization', `Bearer ${admin}`)
        .send({ code: `E${letters}`, name: `E2E Site ${SUFFIX}`, address: 'Rue E2E', city: 'Sfax' })
        .expect(201);

      const me = await api()
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${admin}`)
        .expect(200);
      expect(me.body.sites.map((s: { id: string }) => s.id)).toContain(res.body.id);

      const settings = await api()
        .get(`/api/sites/${res.body.id}/settings`)
        .set('Authorization', `Bearer ${admin}`)
        .expect(200);
      expect(settings.body).toMatchObject({ reminder1Delay: 3, returnDelay: 15 });

      await api()
        .delete(`/api/sites/${res.body.id}`)
        .set('Authorization', `Bearer ${admin}`)
        .expect(200);

      // The deletion is still written to the audit log (without pointing to the removed site).
      let entry = null;
      for (let attempt = 0; attempt < 20 && !entry; attempt++) {
        await new Promise((r) => setTimeout(r, 25));
        entry = await prisma.auditLog.findFirst({
          where: { entity: 'Site', entityId: res.body.id, action: 'DELETION' },
        });
      }
      expect(entry).toMatchObject({ siteId: null });
    });
  });

  describe('New company', () => {
    it('creates the company and its first members in one go', async () => {
      const res = await api()
        .post('/api/companies')
        .set('Authorization', `Bearer ${admin}`)
        .send({
          siteId: siteTunis,
          companyName: `E2E Société ${SUFFIX}`,
          taxId: `E2E${SUFFIX}/A`,
          email: `contact${SUFFIX}@e2e.tn`,
          contractType: 'PRIVATE_OFFICE',
          officeNumber: 'B99',
          members: [
            { firstName: 'Omar', lastName: 'Zaiem', email: `Omar${SUFFIX}@e2e.tn` },
            { firstName: 'Ines', lastName: 'Saidi', email: `ines${SUFFIX}@e2e.tn` },
          ],
        })
        .expect(201);
      created.companyId = res.body.id;

      const members = await api()
        .get(`/api/members?companyId=${created.companyId}`)
        .set('Authorization', `Bearer ${admin}`)
        .expect(200);
      expect(members.body.total).toBe(2);
      expect(members.body.elements.map((m: { email: string }) => m.email)).toContain(
        `omar${SUFFIX}@e2e.tn`,
      );
      expect(members.body.elements[0].pendingCount).toBe(0);
    });

    it('an invalid member blocks the whole creation (nothing is saved)', async () => {
      await api()
        .post('/api/companies')
        .set('Authorization', `Bearer ${admin}`)
        .send({
          siteId: siteTunis,
          companyName: `E2E Invalide ${SUFFIX}`,
          taxId: `E2EX${SUFFIX}`,
          email: `x${SUFFIX}@e2e.tn`,
          contractType: 'OPEN_SPACE',
          members: [{ firstName: 'Sans', lastName: 'Email', email: 'pas-un-email' }],
        })
        .expect(400);
      expect(await prisma.company.count({ where: { taxId: `E2EX${SUFFIX}` } })).toBe(0);
    });
  });

  describe('Invitation', () => {
    it('an account created without a password receives an invitation link', async () => {
      const email = `e2e.invite${SUFFIX}@startupvillage.tn`;
      const res = await api()
        .post('/api/users')
        .set('Authorization', `Bearer ${admin}`)
        .send({
          firstName: 'Fares',
          lastName: 'Belhadj',
          email,
          role: 'RECEPTIONIST',
          siteIds: [siteTunis],
        })
        .expect(201);
      created.userId = res.body.id;
      expect(res.body.invitationSent).toBe(true);

      const invitation = box.received.find((e) => e.to === email);
      expect(invitation?.subject).toContain('Mersoul');
      const link = /reset-password\?token=([^"\s]+)/.exec(invitation!.text)!;
      const tokenFromLink = decodeURIComponent(link[1]);

      // The link lets the person choose a password, then sign in with it.
      await api()
        .post('/api/auth/reset-password')
        .send({ token: tokenFromLink, password: 'Bienvenue2026' })
        .expect(200);
      await token(email, 'Bienvenue2026');

      // Single use: the same link no longer works.
      await api()
        .post('/api/auth/reset-password')
        .send({ token: tokenFromLink, password: 'Autre2026x' })
        .expect(400);
    });

    it('the invitation can be sent again; only the super admin can do it', async () => {
      await api()
        .post(`/api/users/${created.userId}/invitation`)
        .set('Authorization', `Bearer ${managerTunis}`)
        .expect(403);
      const before = box.received.length;
      await api()
        .post(`/api/users/${created.userId}/invitation`)
        .set('Authorization', `Bearer ${admin}`)
        .expect(201);
      expect(box.received.length).toBe(before + 1);
    });
  });

  describe('Audit log', () => {
    it('entries come with their author and a readable label', async () => {
      const res = await api()
        .get(`/api/audit?entity=Company&size=5`)
        .set('Authorization', `Bearer ${admin}`)
        .expect(200);
      const creation = res.body.elements.find(
        (e: { entityId: string; action: string }) =>
          e.entityId === created.companyId && e.action === 'CREATION',
      );
      expect(creation.user).toMatchObject({ firstName: expect.any(String) });
      expect(creation.label).toBe(`E2E Société ${SUFFIX}`);
    });

    it('category filters: logins, settings', async () => {
      const logins = await api()
        .get('/api/audit?category=LOGIN&size=20')
        .set('Authorization', `Bearer ${admin}`)
        .expect(200);
      expect(logins.body.elements.length).toBeGreaterThan(0);
      for (const entry of logins.body.elements) {
        expect([
          'LOGIN',
          'LOGIN_FAILED',
          'RESET_REQUESTED',
          'PASSWORD_RESET',
          'PASSWORD_CHANGED',
        ]).toContain(entry.action);
      }

      const settings = await api()
        .get('/api/audit?category=SETTINGS&size=20')
        .set('Authorization', `Bearer ${admin}`)
        .expect(200);
      for (const entry of settings.body.elements) {
        expect(entry.action).not.toBe('LOGIN');
        expect(['IncomingMail', 'Pickup']).not.toContain(entry.entity);
      }

      await api()
        .get('/api/audit?category=OTHER')
        .set('Authorization', `Bearer ${admin}`)
        .expect(400);
    });

    it('a manager only sees the entries of their site', async () => {
      const res = await api()
        .get('/api/audit?category=MAIL&size=50')
        .set('Authorization', `Bearer ${managerTunis}`)
        .expect(200);
      for (const entry of res.body.elements) {
        expect(entry.siteId).toBe(siteTunis);
      }
    });
  });

  describe('My account', () => {
    let frontDesk: string;
    const email = `e2e.compte${SUFFIX}@startupvillage.tn`;

    beforeAll(async () => {
      const res = await api()
        .post('/api/users')
        .set('Authorization', `Bearer ${admin}`)
        .send({
          firstName: 'Sana',
          lastName: 'Karray',
          email,
          password: PASSWORD,
          role: 'RECEPTIONIST',
          siteIds: [siteTunis],
        })
        .expect(201);
      created.frontDeskUserId = res.body.id;
      frontDesk = await token(email);
    });

    afterAll(async () => {
      await prisma.user.update({
        where: { id: created.frontDeskUserId },
        data: { active: false },
      });
    });

    it('every role can change their own name, but not their role', async () => {
      const res = await api()
        .patch('/api/auth/me')
        .set('Authorization', `Bearer ${frontDesk}`)
        .send({ firstName: 'Sanaa' })
        .expect(200);
      expect(res.body).toMatchObject({ firstName: 'Sanaa', role: 'RECEPTIONIST' });

      await api()
        .patch('/api/auth/me')
        .set('Authorization', `Bearer ${frontDesk}`)
        .send({ role: 'SUPER_ADMIN' })
        .expect(400);
    });

    it('changing one’s password requires the current one', async () => {
      await api()
        .put('/api/auth/me/password')
        .set('Authorization', `Bearer ${frontDesk}`)
        .send({ currentPassword: 'mauvais', password: 'Nouveau2026' })
        .expect(400);
      await api()
        .put('/api/auth/me/password')
        .set('Authorization', `Bearer ${frontDesk}`)
        .send({ currentPassword: PASSWORD, password: 'court' })
        .expect(400);
      await api()
        .put('/api/auth/me/password')
        .set('Authorization', `Bearer ${frontDesk}`)
        .send({ currentPassword: PASSWORD, password: 'Nouveau2026' })
        .expect(200);
      await token(email, 'Nouveau2026');

      const entry = await prisma.auditLog.findFirstOrThrow({
        where: { action: 'PASSWORD_CHANGED', userId: created.frontDeskUserId },
      });
      expect(JSON.stringify(entry)).not.toContain('Nouveau2026');
    });

    it('lists the latest logins of the signed-in user only', async () => {
      const res = await api()
        .get('/api/auth/me/logins')
        .set('Authorization', `Bearer ${frontDesk}`)
        .expect(200);
      expect(res.body.length).toBeGreaterThanOrEqual(2);
      expect(res.body[0]).toHaveProperty('ipAddress');
      expect(res.body[0]).toHaveProperty('dateTime');
    });

    it('a receptionist still cannot manage accounts', async () => {
      await api().get('/api/users').set('Authorization', `Bearer ${frontDeskTunis}`).expect(403);
    });
  });
});
