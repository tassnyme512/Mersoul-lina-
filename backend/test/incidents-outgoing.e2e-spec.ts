/**
 * End-to-end tests of incidents (ADM-03), outgoing mail (SOR-01 to SOR-03)
 * and the receptionist's home screen (GET /mails/today).
 * Prerequisites: database with migrations and test data (npm run db:migrate, npm run db:seed).
 */
import { Readable } from 'node:stream';
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/configure-app.js';
import { StorageService } from '../src/storage/storage.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { MailService } from '../src/mail/mail.service.js';

const PASSWORD = 'Mersoullina@2026';
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

/** Fake S3 storage: files stay in memory. */
class InMemoryStorage {
  files = new Map<string, { content: Buffer; type: string }>();
  async onModuleInit() {}
  async save(key: string, content: Buffer, type: string) {
    this.files.set(key, { content, type });
  }
  async read(key: string) {
    const file = this.files.get(key)!;
    return {
      stream: Readable.from(file.content),
      contentType: file.type,
      size: file.content.length,
    };
  }
}

describe('Incidents, outgoing mail and home screen (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const storage = new InMemoryStorage();
  let frontDeskTunis: string;
  let frontDeskCharguia: string;
  let managerTunis: string;
  let siteTunis: string;
  let mailTunis: { id: string; internalNumber: string };

  const api = () => request(app.getHttpServer());
  const token = async (email: string) =>
    (await api().post('/api/auth/login').send({ email, password: PASSWORD }).expect(200)).body
      .accessToken as string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(StorageService)
      .useValue(storage)
      .overrideProvider(MailService)
      .useValue({ send: async () => undefined })
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    frontDeskTunis = await token('accueil.tunis@startupvillage.tn');
    frontDeskCharguia = await token('accueil.charguia@startupvillage.tn');
    managerTunis = await token('manager.tunis@startupvillage.tn');
    siteTunis = (await prisma.site.findUniqueOrThrow({ where: { code: 'TUN' } })).id;
    mailTunis = await prisma.incomingMail.findFirstOrThrow({
      where: { siteId: siteTunis, type: 'PARCEL' },
      select: { id: true, internalNumber: true },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Incidents', () => {
    let incidentId: string;

    it('a receptionist declares an incident from the mail number, with a photo', async () => {
      const res = await api()
        .post('/api/incidents')
        .set('Authorization', `Bearer ${frontDeskTunis}`)
        .send({
          mailNumber: mailTunis.internalNumber.toLowerCase(),
          type: 'DAMAGED',
          description: 'Carton déchiré à l’angle, contenu visible.',
        })
        .expect(201);
      incidentId = res.body.id;
      expect(res.body).toMatchObject({
        status: 'OPEN',
        siteId: siteTunis,
        hasPhoto: false,
        mail: { internalNumber: mailTunis.internalNumber },
      });
      expect(res.body.number).toBeGreaterThan(0);

      const photo = await api()
        .post(`/api/incidents/${incidentId}/photo`)
        .set('Authorization', `Bearer ${frontDeskTunis}`)
        .attach('photo', PNG, { filename: 'carton.png', contentType: 'image/png' })
        .expect(201);
      expect(photo.body.hasPhoto).toBe(true);
      expect(photo.body).not.toHaveProperty('photoKey');

      const image = await api()
        .get(`/api/incidents/${incidentId}/photo`)
        .set('Authorization', `Bearer ${managerTunis}`)
        .expect(200);
      expect(image.headers['content-type']).toBe('image/png');
    });

    it('unknown number: 404; mail of another site: 403', async () => {
      await api()
        .post('/api/incidents')
        .set('Authorization', `Bearer ${frontDeskTunis}`)
        .send({ mailNumber: 'TUN-19990101-0001', type: 'LOST', description: 'Introuvable.' })
        .expect(404);
      await api()
        .post('/api/incidents')
        .set('Authorization', `Bearer ${frontDeskCharguia}`)
        .send({ mailNumber: mailTunis.internalNumber, type: 'LOST', description: 'Introuvable.' })
        .expect(403);
    });

    it('a receptionist cannot close an incident; a manager can, once', async () => {
      await api()
        .post(`/api/incidents/${incidentId}/resolve`)
        .set('Authorization', `Bearer ${frontDeskTunis}`)
        .send({ resolution: 'Société prévenue.' })
        .expect(403);
      const res = await api()
        .post(`/api/incidents/${incidentId}/resolve`)
        .set('Authorization', `Bearer ${managerTunis}`)
        .send({ resolution: 'Société prévenue, réclamation envoyée au transporteur.' })
        .expect(200);
      expect(res.body).toMatchObject({ status: 'RESOLVED', resolvedBy: { firstName: 'Nadia' } });
      await api()
        .post(`/api/incidents/${incidentId}/resolve`)
        .set('Authorization', `Bearer ${managerTunis}`)
        .send({ resolution: 'Encore.' })
        .expect(400);
    });

    it('lists the incidents of the site and the 30-day incident rate', async () => {
      const list = await api()
        .get(`/api/incidents?siteId=${siteTunis}&status=RESOLVED`)
        .set('Authorization', `Bearer ${managerTunis}`)
        .expect(200);
      expect(list.body.elements.map((i: { id: string }) => i.id)).toContain(incidentId);

      const summary = await api()
        .get(`/api/incidents/summary?siteId=${siteTunis}`)
        .set('Authorization', `Bearer ${managerTunis}`)
        .expect(200);
      expect(summary.body.incidents30).toBeGreaterThan(0);
      expect(summary.body.rate).toBeGreaterThan(0);

      // La Charguia's receptionist does not see the incidents of Tunis.
      const other = await api()
        .get('/api/incidents?size=100')
        .set('Authorization', `Bearer ${frontDeskCharguia}`)
        .expect(200);
      expect(other.body.elements.map((i: { id: string }) => i.id)).not.toContain(incidentId);
    });
  });

  describe('Outgoing mail', () => {
    let outgoingId: string;

    it('records an item with a number SITE-S-YYYYMMDD-NNNN', async () => {
      const company = await prisma.company.findFirstOrThrow({
        where: { siteId: siteTunis, active: true },
      });
      const res = await api()
        .post('/api/outgoing-mails')
        .set('Authorization', `Bearer ${frontDeskTunis}`)
        .send({
          siteId: siteTunis,
          companyId: company.id,
          recipient: 'Cabinet Haddad',
          address: '12 rue de la Liberté, 3000 Sfax',
        })
        .expect(201);
      outgoingId = res.body.id;
      expect(res.body.internalNumber).toMatch(/^TUN-S-\d{8}-\d{4}$/);
      expect(res.body).toMatchObject({ status: 'PREPARED', hasScan: false, carrier: null });
      expect(res.body).not.toHaveProperty('scanUrl');
    });

    it('a company of another site is refused', async () => {
      const other = await prisma.company.findFirstOrThrow({
        where: { site: { code: 'CHA' }, active: true },
      });
      await api()
        .post('/api/outgoing-mails')
        .set('Authorization', `Bearer ${frontDeskTunis}`)
        .send({ siteId: siteTunis, companyId: other.id, recipient: 'X', address: 'Adresse longue' })
        .expect(400);
    });

    it('adds the scan, then sends and delivers the item', async () => {
      const files = await api()
        .post(`/api/outgoing-mails/${outgoingId}/files`)
        .set('Authorization', `Bearer ${frontDeskTunis}`)
        .attach('scan', PNG, { filename: 'scan.png', contentType: 'image/png' })
        .expect(201);
      expect(files.body).toMatchObject({ hasScan: true, hasDepositProof: false });
      await api()
        .get(`/api/outgoing-mails/${outgoingId}/files/scan`)
        .set('Authorization', `Bearer ${frontDeskTunis}`)
        .expect(200);
      await api()
        .get(`/api/outgoing-mails/${outgoingId}/files/other`)
        .set('Authorization', `Bearer ${frontDeskTunis}`)
        .expect(400);

      await api()
        .post(`/api/outgoing-mails/${outgoingId}/deliver`)
        .set('Authorization', `Bearer ${frontDeskTunis}`)
        .expect(400);
      const sent = await api()
        .post(`/api/outgoing-mails/${outgoingId}/send`)
        .set('Authorization', `Bearer ${frontDeskTunis}`)
        .send({ trackingNumber: 'AX123456' })
        .expect(200);
      expect(sent.body).toMatchObject({ status: 'SENT', trackingNumber: 'AX123456' });
      const delivered = await api()
        .post(`/api/outgoing-mails/${outgoingId}/deliver`)
        .set('Authorization', `Bearer ${frontDeskTunis}`)
        .expect(200);
      expect(delivered.body.status).toBe('DELIVERED');
    });

    it('a manager can view the items but not record one', async () => {
      const list = await api()
        .get(`/api/outgoing-mails?siteId=${siteTunis}&search=Haddad`)
        .set('Authorization', `Bearer ${managerTunis}`)
        .expect(200);
      expect(list.body.elements.length).toBeGreaterThan(0);
      expect(list.body.counters).toHaveProperty('PREPARED');
      await api()
        .post(`/api/outgoing-mails/${outgoingId}/send`)
        .set('Authorization', `Bearer ${managerTunis}`)
        .send({})
        .expect(403);
    });
  });

  describe('Home screen', () => {
    it("GET /mails/today: the front desk's day", async () => {
      const res = await api()
        .get(`/api/mails/today?siteId=${siteTunis}`)
        .set('Authorization', `Bearer ${frontDeskTunis}`)
        .expect(200);
      expect(res.body.received.byType).toHaveProperty('PARCEL');
      expect(res.body.pending.total).toBeGreaterThan(0);
      expect(res.body.pending.over7Days).toBeLessThanOrEqual(res.body.pending.total);
      expect(typeof res.body.outgoingToPrepare).toBe('number');
      expect(typeof res.body.openIncidents).toBe('number');
    });
  });
});
