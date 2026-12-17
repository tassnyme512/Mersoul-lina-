/**
 * End-to-end tests of mail reception (REC, US-02, US-03).
 * Prerequisites: Docker database with migrations and test data.
 * The S3 storage is replaced here by in-memory storage: RustFS is not needed for these tests.
 * Emails are not sent (replaced by an empty function).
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
/** Plus petite image PNG valide (1 × 1 pixel). */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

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

describe('Mail reception (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let frontDeskTunis: string;
  let managerTunis: string;
  let managerCharguia: string;
  let siteTunis: string;
  let siteCharguia: string;
  let companyTunis: { id: string };
  let otherCompanyTunis: { id: string };
  let otherCompanyMember: { id: string };
  let locationTunis: { id: string };
  let locationCharguia: { id: string };
  let carrier: { id: string };
  let mailId: string;

  const api = () => request(app.getHttpServer());
  const token = async (email: string) =>
    (await api().post('/api/auth/login').send({ email, password: PASSWORD }).expect(200)).body
      .accessToken as string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(StorageService)
      .useValue(new InMemoryStorage())
      // Emails are tested in notifications.e2e-spec.ts: here, they are not sent.
      .overrideProvider(MailService)
      .useValue({ send: async () => {} })
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    frontDeskTunis = await token('accueil.tunis@startupvillage.tn');
    managerTunis = await token('manager.tunis@startupvillage.tn');
    managerCharguia = await token('manager.charguia@startupvillage.tn');

    siteTunis = (await prisma.site.findUniqueOrThrow({ where: { code: 'TUN' } })).id;
    siteCharguia = (await prisma.site.findUniqueOrThrow({ where: { code: 'CHA' } })).id;
    companyTunis = await prisma.company.findUniqueOrThrow({
      where: { taxId: '1234567A/A/M/000' },
    });
    otherCompanyTunis = await prisma.company.findUniqueOrThrow({
      where: { taxId: '2345678B/A/M/000' },
    });
    otherCompanyMember = await prisma.member.findFirstOrThrow({
      where: { companyId: otherCompanyTunis.id },
    });
    // Location specific to this test file: A2 would fill up over the runs (capacity 20).
    locationTunis = await prisma.location.create({
      data: {
        siteId: siteTunis,
        code: `C${Date.now().toString(36)}`,
        label: 'Emplacement de test (courriers)',
        capacity: 1000,
      },
    });
    locationCharguia = await prisma.location.findFirstOrThrow({
      where: { siteId: siteCharguia, code: 'A1' },
    });
    carrier = await prisma.carrier.findFirstOrThrow({ where: { name: 'Aramex' } });
  });

  afterAll(async () => {
    // Deactivated (not deleted: mail is stored there). It no longer appears in the application.
    await prisma.location.update({ where: { id: locationTunis.id }, data: { active: false } });
    await app.close();
  });

  const parcel = () => ({
    siteId: siteTunis,
    type: 'PARCEL',
    carrierId: carrier.id,
    trackingNumber: 'ARX-4472-8810',
    companyId: companyTunis.id,
    locationId: locationTunis.id,
  });

  it('a receptionist records a parcel: internal number, status RECEIVED', async () => {
    const res = await api()
      .post('/api/mails')
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .send(parcel())
      .expect(201);
    mailId = res.body.id;
    expect(res.body.internalNumber).toMatch(/^TUN-\d{8}-\d{4}$/);
    expect(res.body.status).toBe('RECEIVED');
    expect(res.body.priority).toBe('NORMAL');
    expect(res.body.registeredBy.lastName).toBe('Ayari');
  });

  it('two mails in a row get consecutive numbers', async () => {
    const a = await api()
      .post('/api/mails')
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .send(parcel())
      .expect(201);
    const b = await api()
      .post('/api/mails')
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .send(parcel())
      .expect(201);
    const number = (n: string) => Number(n.slice(-4));
    expect(number(b.body.internalNumber)).toBe(number(a.body.internalNumber) + 1);
  });

  it('registered mail without a tracking number is rejected (RG-4)', async () => {
    const { trackingNumber: _, ...withoutTracking } = parcel();
    const res = await api()
      .post('/api/mails')
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .send({ ...withoutTracking, type: 'REGISTERED' })
      .expect(400);
    expect(res.body.message).toContain('recommandé');
  });

  it('a confidential document with a description is rejected', async () => {
    await api()
      .post('/api/mails')
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .send({ ...parcel(), type: 'DOCUMENT_CONFIDENTIAL', description: 'Contrat signé' })
      .expect(400);
  });

  it('a member of another company is rejected', async () => {
    await api()
      .post('/api/mails')
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .send({ ...parcel(), memberId: otherCompanyMember.id })
      .expect(400);
  });

  it('a location from another site is rejected', async () => {
    await api()
      .post('/api/mails')
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .send({ ...parcel(), locationId: locationCharguia.id })
      .expect(400);
  });

  it('a Tunis receptionist cannot record mail for La Charguia (403)', async () => {
    await api()
      .post('/api/mails')
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .send({ ...parcel(), siteId: siteCharguia })
      .expect(403);
  });

  it('photos: upload then read the image', async () => {
    const res = await api()
      .post(`/api/mails/${mailId}/photos`)
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .attach('photos', PNG, { filename: 'colis.png', contentType: 'image/png' })
      .expect(201);
    expect(res.body.photos).toHaveLength(1);

    const image = await api()
      .get(`/api/mails/${mailId}/photos/${res.body.photos[0].id}`)
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .expect(200);
    expect(image.headers['content-type']).toContain('image/png');
  });

  it('a file that is not an image is rejected', async () => {
    await api()
      .post(`/api/mails/${mailId}/photos`)
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .attach('photos', Buffer.from('pas une image'), {
        filename: 'note.txt',
        contentType: 'text/plain',
      })
      .expect(400);
  });

  it('a confidential document cannot be photographed', async () => {
    const confidential = await api()
      .post('/api/mails')
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .send({ ...parcel(), type: 'DOCUMENT_CONFIDENTIAL' })
      .expect(201);
    expect(confidential.body.confidentiality).toBe('CONFIDENTIAL');
    await api()
      .post(`/api/mails/${confidential.body.id}/photos`)
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .attach('photos', PNG, { filename: 'doc.png', contentType: 'image/png' })
      .expect(400);
  });

  it('the La Charguia manager cannot see this Tunis mail (403)', async () => {
    await api()
      .get(`/api/mails/${mailId}`)
      .set('Authorization', `Bearer ${managerCharguia}`)
      .expect(403);
  });

  it('validation: NOTIFIED, QR code created, arrival email sent', async () => {
    const res = await api()
      .post(`/api/mails/${mailId}/validate`)
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .expect(200);
    expect(res.body.status).toBe('NOTIFIED');

    const code = await prisma.pickupCode.findUniqueOrThrow({ where: { mailId } });
    expect(code.token.length).toBeGreaterThanOrEqual(40);
    expect(code.used).toBe(false);
    const notification = await prisma.notification.findFirstOrThrow({ where: { mailId } });
    expect(notification.type).toBe('ARRIVAL');
    // The email is sent in the background: it is either still being sent, or already sent.
    expect(['PENDING', 'SENT']).toContain(notification.sendStatus);
  });

  it('a mail cannot be validated twice', async () => {
    await api()
      .post(`/api/mails/${mailId}/validate`)
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .expect(400);
  });

  it('no more photos after validation', async () => {
    await api()
      .post(`/api/mails/${mailId}/photos`)
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .attach('photos', PNG, { filename: 'tard.png', contentType: 'image/png' })
      .expect(400);
  });

  it('list: search by number, filter by status, counters', async () => {
    const detail = await api()
      .get(`/api/mails/${mailId}`)
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .expect(200);
    const list = await api()
      .get(`/api/mails?siteId=${siteTunis}&search=${detail.body.internalNumber}`)
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .expect(200);
    expect(list.body.total).toBe(1);

    const notifies = await api()
      .get(`/api/mails?siteId=${siteTunis}&status=NOTIFIED`)
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .expect(200);
    expect(notifies.body.elements.every((c: { status: string }) => c.status === 'NOTIFIED')).toBe(
      true,
    );

    const counters = await api()
      .get(`/api/mails/counters?siteId=${siteTunis}`)
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .expect(200);
    expect(counters.body.byStatus.NOTIFIED).toBeGreaterThanOrEqual(1);
    expect(counters.body.pending).toBeGreaterThanOrEqual(1);
  });

  it('received date correction: forbidden for the receptionist, allowed for the manager and logged', async () => {
    const yesterday = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    await api()
      .patch(`/api/mails/${mailId}/received-at`)
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .send({ receivedAt: yesterday })
      .expect(403);
    await api()
      .patch(`/api/mails/${mailId}/received-at`)
      .set('Authorization', `Bearer ${managerTunis}`)
      .send({ receivedAt: yesterday })
      .expect(200);

    await new Promise((resolve) => setTimeout(resolve, 200));
    const entry = await prisma.auditLog.findFirstOrThrow({
      where: { entity: 'IncomingMail', entityId: mailId, action: 'UPDATE' },
      orderBy: { dateTime: 'desc' },
    });
    expect(entry.valuesBefore).toHaveProperty('receivedAt');
  });
});
