/**
 * End-to-end tests of counter pickup (RET-01 to RET-07, US-05 to US-07, RG-5 to RG-7).
 * Prerequisites: Docker database with migrations and test data.
 * The email server and the S3 storage are replaced by in-memory versions.
 */
import { Readable } from 'node:stream';
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { PNG } from 'pngjs';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/configure-app.js';
import { StorageService } from '../src/storage/storage.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { MailService, type Email } from '../src/mail/mail.service.js';

const PASSWORD = 'Mersoullina@2026';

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

class Mailbox {
  received: Email[] = [];
  async send(email: Email) {
    this.received.push(email);
  }
}

/** A "signature": a PNG image with a stroke, like the one the screen produces. */
function signaturePng(): string {
  const image = new PNG({ width: 160, height: 60 });
  for (let x = 0; x < 160; x++) {
    for (let y = 0; y < 60; y++) {
      const i = (y * 160 + x) * 4;
      const stroke = Math.abs(y - 30 - Math.round(15 * Math.sin(x / 9))) < 2;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = stroke ? 20 : 255;
      image.data[i + 3] = 255;
    }
  }
  return `data:image/png;base64,${PNG.sync.write(image).toString('base64')}`;
}

describe('Counter pickup (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const box = new Mailbox();
  const storage = new InMemoryStorage();
  let frontDeskTunis: string;
  let managerTunis: string;
  let managerCharguia: string;
  let siteTunis: string;
  let medianet: { id: string };
  let ifm: { id: string };
  let sarra: { id: string; email: string; firstName: string; lastName: string };
  let youssef: { id: string };
  let location: { id: string };
  const SIGNATURE = signaturePng();

  const api = () => request(app.getHttpServer());
  const token = async (email: string) =>
    (await api().post('/api/auth/login').send({ email, password: PASSWORD })).body
      .accessToken as string;

  /** Records and (by default) validates a mail; returns its id, its number and its QR code. */
  async function mail(
    options: {
      companyId?: string;
      memberId?: string | null;
      confidential?: boolean;
      validate?: boolean;
    } = {},
  ) {
    const creation = await api()
      .post('/api/mails')
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .send({
        siteId: siteTunis,
        type: options.confidential ? 'DOCUMENT_CONFIDENTIAL' : 'PARCEL',
        companyId: options.companyId ?? medianet.id,
        memberId: options.memberId === null ? undefined : (options.memberId ?? sarra.id),
        locationId: location.id,
      })
      .expect(201);
    const id = creation.body.id as string;
    if (options.validate !== false) {
      await api()
        .post(`/api/mails/${id}/validate`)
        .set('Authorization', `Bearer ${frontDeskTunis}`)
        .expect(200);
    }
    const code = await prisma.pickupCode.findUnique({ where: { mailId: id } });
    return { id, number: creation.body.internalNumber as string, token: code?.token ?? '' };
  }

  const handover = (data: Record<string, unknown>) =>
    api()
      .post('/api/pickups')
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .send({
        idDocumentType: 'CIN',
        idDocumentLastChars: '4821',
        signature: SIGNATURE,
        ...data,
      });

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

    frontDeskTunis = await token('accueil.tunis@startupvillage.tn');
    managerTunis = await token('manager.tunis@startupvillage.tn');
    managerCharguia = await token('manager.charguia@startupvillage.tn');
    siteTunis = (await prisma.site.findUniqueOrThrow({ where: { code: 'TUN' } })).id;
    medianet = await prisma.company.findUniqueOrThrow({
      where: { taxId: '1234567A/A/M/000' },
    });
    ifm = await prisma.company.findUniqueOrThrow({
      where: { taxId: '2345678B/A/M/000' },
    });
    [sarra, youssef] = await prisma.member.findMany({
      where: { companyId: medianet.id, active: true },
      orderBy: { firstName: 'asc' },
    });
    // Location specific to this test file (A2 would fill up over the runs).
    location = await prisma.location.create({
      data: {
        siteId: siteTunis,
        code: `R${Date.now().toString(36)}`,
        label: 'Emplacement de test (retraits)',
        capacity: 1000,
      },
    });
  });

  afterAll(async () => {
    await prisma.location.update({ where: { id: location.id }, data: { active: false } });
    await app.close();
  });

  it('QR code scan: the mail and its location (US-05)', async () => {
    const { id, token } = await mail();
    const res = await api()
      .get(`/api/pickups/code/${token}`)
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .expect(200);
    expect(res.body).toMatchObject({ id, status: 'NOTIFIED', confidential: false });
    expect(res.body.location.code).toBeDefined();
    expect(res.body.member.id).toBe(sarra.id);
  });

  it('unknown QR code: 404; mail not validated yet: 409', async () => {
    await api()
      .get('/api/pickups/code/anything')
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .expect(404);
    const { number } = await mail({ validate: false });
    const res = await api()
      .get(`/api/pickups/number/${number}`)
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .expect(409);
    expect(res.body.message).toContain('pas encore été validé');
  });

  it('handover to the recipient: PICKED_UP, QR invalidated, signature, IP, agent and confirmation email (US-06, US-07)', async () => {
    const { id, token } = await mail();
    const res = await handover({ mailIds: [id], memberId: sarra.id }).expect(201);

    expect(res.body).toMatchObject({
      collectorName: `${sarra.firstName} ${sarra.lastName}`,
      isProxy: false,
      idDocumentType: 'CIN',
      idDocumentLastChars: '4821',
      siteId: siteTunis,
    });
    expect(res.body.ipAddress).toBeTruthy();
    expect(res.body.agent.firstName).toBe('Rania');
    expect(res.body).not.toHaveProperty('signatureUrl');

    const inDb = await prisma.incomingMail.findUniqueOrThrow({
      where: { id },
      include: { pickupCode: true },
    });
    expect(inDb.status).toBe('PICKED_UP');
    expect(inDb.pickupCode!.used).toBe(true);

    // The signature is kept as an image and can be read back (with the right access).
    const image = await api()
      .get(`/api/pickups/${res.body.id}/signature`)
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .buffer(true)
      .parse((r, dayEnd) => {
        const parts: Buffer[] = [];
        r.on('data', (m: Buffer) => parts.push(m));
        r.on('end', () => dayEnd(null, Buffer.concat(parts)));
      })
      .expect(200);
    expect((image.body as Buffer).equals(Buffer.from(SIGNATURE.split(',')[1], 'base64'))).toBe(
      true,
    );

    // RG-6: the same QR code is rejected, with the pickup date.
    const rescan = await api()
      .get(`/api/pickups/code/${token}`)
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .expect(409);
    expect(rescan.body.message).toContain('déjà utilisé');
    expect(rescan.body.message).toContain('remis le');

    // Confirmation sent to the recipient.
    await new Promise((r) => setTimeout(r, 300));
    const email = box.received.find(
      (e) => e.to === sarra.email && e.subject === `Retrait confirmé : ${inDb.internalNumber}`,
    );
    expect(email).toBeDefined();
    expect(email!.html).toContain('CIN ••• 4821');
    const notification = await prisma.notification.findFirstOrThrow({
      where: { mailId: id, type: 'PICKUP_CONFIRMATION' },
    });
    expect(notification.sendStatus).toBe('SENT');
  });

  it('a handover cannot be done twice (409)', async () => {
    const { id } = await mail();
    await handover({ mailIds: [id], memberId: sarra.id }).expect(201);
    await handover({ mailIds: [id], memberId: sarra.id }).expect(409);
  });

  it('RG-5: confidential document refused to a proxy or to another member, accepted for the recipient', async () => {
    const { id } = await mail({ confidential: true });
    const extérieur = await handover({ mailIds: [id], collectorName: 'Karim Ben Amor' }).expect(
      403,
    );
    expect(extérieur.body.message).toContain('seul le destinataire nommé');
    await handover({ mailIds: [id], memberId: youssef.id }).expect(403);
    await handover({ mailIds: [id], memberId: sarra.id }).expect(201);
  });

  it('RET-06 / RET-07: several mails, a single signature, collected by a proxy', async () => {
    const forSarra = await mail();
    const forYoussef = await mail({ memberId: youssef.id });
    const forCompany = await mail({ memberId: null });

    const res = await handover({
      mailIds: [forSarra.id, forYoussef.id, forCompany.id],
      memberId: sarra.id,
    }).expect(201);
    // Sarra also collects Youssef's mail: she is his proxy for that one.
    expect(res.body.isProxy).toBe(true);
    expect(res.body.mails).toHaveLength(3);
    const statuses = await prisma.incomingMail.findMany({
      where: { id: { in: [forSarra.id, forYoussef.id, forCompany.id] } },
      select: { status: true, pickupId: true },
    });
    expect(statuses.every((c) => c.status === 'PICKED_UP' && c.pickupId === res.body.id)).toBe(
      true,
    );
  });

  it('named outside proxy, for a non-confidential mail', async () => {
    const { id } = await mail();
    const res = await handover({ mailIds: [id], collectorName: 'Karim Ben Amor' }).expect(201);
    expect(res.body).toMatchObject({
      collectorName: 'Karim Ben Amor',
      isProxy: true,
      member: null,
    });
  });

  it('refused: different companies, wrong ID characters, missing signature, no person given', async () => {
    const a = await mail();
    const b = await mail({ companyId: ifm.id, memberId: null });
    await handover({ mailIds: [a.id, b.id], memberId: sarra.id }).expect(400);
    await handover({ mailIds: [a.id], memberId: sarra.id, idDocumentLastChars: '48' }).expect(400);
    await handover({ mailIds: [a.id], memberId: sarra.id, signature: '' }).expect(400);
    await handover({ mailIds: [a.id] }).expect(400);
    // The mail has not moved.
    const inDb = await prisma.incomingMail.findUniqueOrThrow({ where: { id: a.id } });
    expect(inDb.status).toBe('NOTIFIED');
  });

  it('rights: only the front desk hands over; a manager of another site cannot see the proof', async () => {
    const { id } = await mail();
    await api()
      .post('/api/pickups')
      .set('Authorization', `Bearer ${managerTunis}`)
      .send({
        mailIds: [id],
        memberId: sarra.id,
        idDocumentType: 'CIN',
        idDocumentLastChars: '4821',
        signature: SIGNATURE,
      })
      .expect(403);
    const res = await handover({ mailIds: [id], memberId: sarra.id }).expect(201);
    await api()
      .get(`/api/pickups/${res.body.id}`)
      .set('Authorization', `Bearer ${managerTunis}`)
      .expect(200);
    await api()
      .get(`/api/pickups/${res.body.id}`)
      .set('Authorization', `Bearer ${managerCharguia}`)
      .expect(403);
  });

  it('RG-7: a recorded pickup can be neither modified nor deleted (even directly in the database)', async () => {
    const { id } = await mail();
    const res = await handover({ mailIds: [id], memberId: sarra.id }).expect(201);
    await expect(
      prisma.pickup.update({
        where: { id: res.body.id },
        data: { collectorName: 'Quelqu’un d’autre' },
      }),
    ).rejects.toThrow();
    await expect(prisma.pickup.delete({ where: { id: res.body.id } })).rejects.toThrow();
  });

  it('"to hand over" list: the validated mail is in it, then disappears once handed over', async () => {
    const { id, number } = await mail();
    const before = await api()
      .get(`/api/pickups/to-hand-over?siteId=${siteTunis}&search=${number}`)
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .expect(200);
    expect(before.body.map((c: { id: string }) => c.id)).toContain(id);

    await handover({ mailIds: [id], memberId: sarra.id }).expect(201);
    const after = await api()
      .get(`/api/pickups/to-hand-over?siteId=${siteTunis}&search=${number}`)
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .expect(200);
    expect(after.body).toHaveLength(0);
  });

  it('the mail detail shows its pickup', async () => {
    const { id } = await mail();
    await handover({ mailIds: [id], collectorName: 'Karim Ben Amor' }).expect(201);
    const detail = await api()
      .get(`/api/mails/${id}`)
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .expect(200);
    expect(detail.body.status).toBe('PICKED_UP');
    expect(detail.body.pickup).toMatchObject({
      collectorName: 'Karim Ben Amor',
      isProxy: true,
    });
  });
});
