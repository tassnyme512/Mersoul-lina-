/**
 * End-to-end tests of notifications (NOT-01 to NOT-03, US-03, US-04) and "forgot password".
 * Prerequisites: Docker database with migrations and test data.
 * The email server and the S3 storage are replaced by in-memory versions:
 * this way each "sent" email can be read and its QR code decoded.
 */
import { Readable } from 'node:stream';
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import jsQRModule from 'jsqr';
import { PNG as PngReader } from 'pngjs';

// jsqr is published as CommonJS: depending on how it is loaded, the function is the export itself or its "default".
const jsQR = ((jsQRModule as unknown as { default?: typeof jsQRModule }).default ??
  jsQRModule) as unknown as (
  data: Uint8ClampedArray,
  width: number,
  height: number,
) => { data: string } | null;
import bcrypt from 'bcryptjs';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/configure-app.js';
import { StorageService } from '../src/storage/storage.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { MailService, type Email } from '../src/mail/mail.service.js';
import { NotificationsService } from '../src/notifications/notifications.service.js';

const PASSWORD = 'Mersoullina@2026';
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

/** Fake email server: keeps emails in memory, and can simulate an outage. */
class Mailbox {
  received: Email[] = [];
  broken = false;
  async send(email: Email) {
    if (this.broken) throw new Error('connect ECONNREFUSED 127.0.0.1:1025');
    this.received.push(email);
  }
  addressedTo(address: string) {
    return this.received.filter((email) => email.to === address);
  }
}

/** Reads a QR code from a PNG image, as the scan screen will. */
function readQr(image: Buffer): string | null {
  const png = PngReader.sync.read(image);
  return jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data ?? null;
}

describe('Notifications and forgot password (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let notifications: NotificationsService;
  const box = new Mailbox();
  const storage = new InMemoryStorage();
  let frontDeskTunis: string;
  let managerCharguia: string;
  let siteTunis: string;
  let medianet: { id: string; email: string };
  let member: { id: string; email: string; firstName: string };
  let location: { id: string };

  const token = async (email: string, password = PASSWORD) =>
    (await request(app.getHttpServer()).post('/api/auth/login').send({ email, password })).body
      .accessToken as string;

  /** Waits until the background send is finished. */
  async function waitForSend(mailId: string) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const notification = await prisma.notification.findFirst({ where: { mailId } });
      if (notification && notification.sendStatus !== 'PENDING') return notification;
      await new Promise((r) => setTimeout(r, 50));
    }
    throw new Error('The notification was not processed.');
  }

  /** Records (with a photo if asked) then validates a mail. */
  async function validatedMail(
    options: {
      confidential?: boolean;
      photo?: boolean;
      forCompany?: boolean;
      missingPhoto?: boolean;
    } = {},
  ) {
    const creation = await request(app.getHttpServer())
      .post('/api/mails')
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .send({
        siteId: siteTunis,
        type: options.confidential ? 'DOCUMENT_CONFIDENTIAL' : 'PARCEL',
        companyId: medianet.id,
        memberId: options.forCompany ? undefined : member.id,
        locationId: location.id,
        sender: 'Ministère des Finances',
      })
      .expect(201);
    const id = creation.body.id as string;
    if (options.photo) {
      await request(app.getHttpServer())
        .post(`/api/mails/${id}/photos`)
        .set('Authorization', `Bearer ${frontDeskTunis}`)
        .attach('photos', PNG, { filename: 'colis.png', contentType: 'image/png' })
        .expect(201);
    }
    if (options.missingPhoto) storage.files.clear();
    await request(app.getHttpServer())
      .post(`/api/mails/${id}/validate`)
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .expect(200);
    return {
      id,
      number: creation.body.internalNumber as string,
      notification: await waitForSend(id),
    };
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(StorageService)
      .useValue(storage)
      .overrideProvider(MailService)
      .useValue(box)
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    notifications = app.get(NotificationsService);

    frontDeskTunis = await token('accueil.tunis@startupvillage.tn');
    managerCharguia = await token('manager.charguia@startupvillage.tn');
    siteTunis = (await prisma.site.findUniqueOrThrow({ where: { code: 'TUN' } })).id;
    medianet = await prisma.company.findUniqueOrThrow({
      where: { taxId: '1234567A/A/M/000' },
    });
    member = await prisma.member.findFirstOrThrow({
      where: { companyId: medianet.id, active: true },
    });
    // Location specific to this test file: A2 would fill up over the runs (capacity 20).
    location = await prisma.location.create({
      data: {
        siteId: siteTunis,
        code: `N${Date.now().toString(36)}`,
        label: 'Emplacement de test (notifications)',
        capacity: 1000,
      },
    });
  });

  afterAll(async () => {
    await prisma.location.update({ where: { id: location.id }, data: { active: false } });
    await app.close();
  });

  it('validation: the email goes out right away, with the site, the hours, the photo and a readable QR code', async () => {
    const start = Date.now();
    const { id, number, notification } = await validatedMail({ photo: true });

    expect(notification.sendStatus).toBe('SENT');
    expect(notification.attempts).toBe(1);
    expect(notification.recipientEmail).toBe(member.email);
    expect(Date.now() - start).toBeLessThan(60_000); // US-03: under a minute

    const email = box.addressedTo(member.email).find((e) => e.subject.includes(number))!;
    expect(email).toBeDefined();
    expect(email.html).toContain(`Bonjour ${member.firstName}`);
    expect(email.html).toContain('Startup Village Tunis');
    expect(email.html).toContain('Du lundi au vendredi');
    expect(email.html).toContain('Ministère des Finances');

    const qr = email.attachments!.find((p) => p.cid === 'qr-retrait')!;
    const photos = email.attachments!.filter((p) => p.cid?.startsWith('photo-'));
    expect(photos).toHaveLength(1);

    // US-04: the QR code can be read, and holds exactly the mail's pickup code.
    const code = await prisma.pickupCode.findUniqueOrThrow({ where: { mailId: id } });
    expect(readQr(qr.content)).toBe(code.token);
  });

  it('confidential document: neither photo nor sender in the email, with the ID document notice', async () => {
    const { number } = await validatedMail({ confidential: true });
    const email = box.addressedTo(member.email).find((e) => e.subject.includes(number))!;
    expect(email.attachments!.filter((p) => p.cid?.startsWith('photo-'))).toHaveLength(0);
    expect(email.html).toContain('Document confidentiel');
    expect(email.html).not.toContain('Ministère des Finances');
  });

  it('photo missing from the storage: the email still goes out, without the photo', async () => {
    const { number, notification } = await validatedMail({ photo: true, missingPhoto: true });
    expect(notification.sendStatus).toBe('SENT');
    const email = box.addressedTo(member.email).find((e) => e.subject.includes(number))!;
    expect(email.attachments!.filter((p) => p.cid?.startsWith('photo-'))).toHaveLength(0);
    expect(email.attachments!.some((p) => p.cid === 'qr-retrait')).toBe(true);
  });

  it('mail for the whole company: email to the company address', async () => {
    const { notification } = await validatedMail({ forCompany: true });
    expect(notification.recipientEmail).toBe(medianet.email);
  });

  it('email server down: FAILED recorded, then a successful retry by the scheduled job', async () => {
    box.broken = true;
    const { id, notification } = await validatedMail();
    expect(notification.sendStatus).toBe('FAILED');
    expect(notification.error).toContain('ECONNREFUSED');

    box.broken = false;
    await notifications.retry();
    const retry = await prisma.notification.findFirstOrThrow({ where: { mailId: id } });
    expect(retry.sendStatus).toBe('SENT');
    expect(retry.attempts).toBe(2);
    expect(retry.error).toBeNull();
  });

  it('after 3 failures, no more automatic retries; "Resend" starts the send again', async () => {
    box.broken = true;
    const { id } = await validatedMail();
    await prisma.notification.updateMany({ where: { mailId: id }, data: { attempts: 3 } });
    box.broken = false;
    await notifications.retry();
    const stillFailing = await prisma.notification.findFirstOrThrow({
      where: { mailId: id },
    });
    expect(stillFailing.sendStatus).toBe('FAILED');

    const res = await request(app.getHttpServer())
      .post(`/api/notifications/${stillFailing.id}/resend`)
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .expect(200);
    expect(res.body.sendStatus).toBe('SENT');
    expect(res.body.attempts).toBe(1);
  });

  it('history: list filtered by mail, counters, and site isolation', async () => {
    const { id, notification } = await validatedMail();

    const list = await request(app.getHttpServer())
      .get(`/api/notifications?mailId=${id}`)
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .expect(200);
    expect(list.body.total).toBe(1);
    expect(list.body.elements[0]).toMatchObject({
      type: 'ARRIVAL',
      channel: 'EMAIL',
      sendStatus: 'SENT',
    });
    expect(list.body.elements[0].mail.internalNumber).toMatch(/^TUN-\d{8}-\d{4}$/);

    const counters = await request(app.getHttpServer())
      .get(`/api/notifications/counters?siteId=${siteTunis}`)
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .expect(200);
    expect(counters.body).toEqual({ failures: expect.any(Number), pending: expect.any(Number) });

    // The La Charguia manager cannot see the Tunis notifications.
    const otherSite = await request(app.getHttpServer())
      .get(`/api/notifications?mailId=${id}`)
      .set('Authorization', `Bearer ${managerCharguia}`)
      .expect(200);
    expect(otherSite.body.total).toBe(0);
    await request(app.getHttpServer())
      .post(`/api/notifications/${notification.id}/resend`)
      .set('Authorization', `Bearer ${managerCharguia}`)
      .expect(403);
  });

  describe('forgot password', () => {
    const email = `test.reinit.${Date.now()}@startupvillage.tn`;

    beforeAll(async () => {
      await prisma.user.create({
        data: {
          email,
          lastName: 'Test',
          firstName: 'Réinit',
          role: 'RECEPTIONIST',
          password: await bcrypt.hash(PASSWORD, 4),
          sites: { connect: { id: siteTunis } },
        },
      });
    });

    afterAll(async () => {
      // No deletion (the audit log refers to it): the test account is deactivated.
      await prisma.user.update({ where: { email }, data: { active: false } });
    });

    it('unknown email: same response, no email sent', async () => {
      const before = box.received.length;
      const res = await request(app.getHttpServer())
        .post('/api/auth/forgot-password')
        .send({ email: 'personne@startupvillage.tn' })
        .expect(200);
      expect(res.body.message).toContain('Si un compte existe');
      await new Promise((r) => setTimeout(r, 100));
      expect(box.received.length).toBe(before);
    });

    it('the received link changes the password, only once', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/forgot-password')
        .send({ email })
        .expect(200);
      await new Promise((r) => setTimeout(r, 100));
      const received = box.addressedTo(email).at(-1)!;
      expect(received.subject).toContain('mot de passe');
      const link = /http:\/\/\S+reset-password\?token=\S+/.exec(received.text)![0];
      const linkToken = decodeURIComponent(new URL(link).searchParams.get('token')!);

      await request(app.getHttpServer())
        .post('/api/auth/reset-password')
        .send({ token: linkToken, password: 'trop-court' })
        .expect(400);
      await request(app.getHttpServer())
        .post('/api/auth/reset-password')
        .send({ token: linkToken, password: 'Nouveau2026' })
        .expect(200);

      // New password accepted, old one rejected.
      expect(await token(email, 'Nouveau2026')).toEqual(expect.any(String));
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email, password: PASSWORD })
        .expect(401);

      // The same link no longer works.
      await request(app.getHttpServer())
        .post('/api/auth/reset-password')
        .send({ token: linkToken, password: 'Encore2026' })
        .expect(400);

      // Nothing sensitive in the audit log.
      const auditLogs = await prisma.auditLog.findMany({
        where: { action: { in: ['RESET_REQUESTED', 'PASSWORD_RESET'] } },
        orderBy: { dateTime: 'desc' },
        take: 4,
      });
      expect(JSON.stringify(auditLogs)).not.toContain('Nouveau2026');
      expect(JSON.stringify(auditLogs)).not.toContain(linkToken);
    });
  });
});
