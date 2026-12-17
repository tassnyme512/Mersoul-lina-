/**
 * End-to-end tests of the dashboard (DASH-01 to DASH-05, US-09: "KPIs displayed and consistent").
 * The database already holds data: we compare the indicators before and after our own mails,
 * and check that the totals add up.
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
import { MailService } from '../src/mail/mail.service.js';

const PASSWORD = 'Mersoullina@2026';
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

class InMemoryStorage {
  async onModuleInit() {}
  async save() {}
  async read() {
    return { stream: Readable.from(Buffer.alloc(0)), contentType: 'image/png', size: 0 };
  }
}

function signaturePng(): string {
  const image = new PNG({ width: 120, height: 40 });
  for (let i = 0; i < image.data.length; i += 4) {
    const stroke = (i / 4) % 120 === Math.floor(i / 4 / 120) * 3;
    image.data[i] = image.data[i + 1] = image.data[i + 2] = stroke ? 0 : 255;
    image.data[i + 3] = 255;
  }
  return `data:image/png;base64,${PNG.sync.write(image).toString('base64')}`;
}

interface Indicators {
  pending: {
    total: number;
    over7Days: number;
    byStatus: Record<string, number>;
    curve: { pending: number }[];
  };
  volume: {
    perDay: { day: string; total: number; perSite: Record<string, number> }[];
    total30Days: number;
    total7Days: number;
  };
  pickup: { averageHours: number | null; count30Days: number };
  perSite: { code: string; pending: number }[];
  sites: { code: string }[];
  toHandle: { inactiveAccounts: unknown[] };
}

describe('Dashboard (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let frontDeskTunis: string;
  let managerTunis: string;
  let managerCharguia: string;
  let admin: string;
  let siteTunis: string;
  let medianet: { id: string };
  let sarra: { id: string };
  let location: { id: string };

  const api = () => request(app.getHttpServer());
  const token = async (email: string) =>
    (await api().post('/api/auth/login').send({ email, password: PASSWORD })).body
      .accessToken as string;
  const indicators = async (qui = managerTunis, siteId: string | null = siteTunis) =>
    (
      await api()
        .get(`/api/dashboard${siteId ? `?siteId=${siteId}` : ''}`)
        .set('Authorization', `Bearer ${qui}`)
        .expect(200)
    ).body as Indicators;

  async function validatedMail() {
    const creation = await api()
      .post('/api/mails')
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .send({
        siteId: siteTunis,
        type: 'PARCEL',
        companyId: medianet.id,
        memberId: sarra.id,
        locationId: location.id,
      })
      .expect(201);
    await api()
      .post(`/api/mails/${creation.body.id}/validate`)
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .expect(200);
    return creation.body.id as string;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(StorageService)
      .useValue(new InMemoryStorage())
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
    admin = await token('admin@startupvillage.tn');
    siteTunis = (await prisma.site.findUniqueOrThrow({ where: { code: 'TUN' } })).id;
    medianet = await prisma.company.findUniqueOrThrow({
      where: { taxId: '1234567A/A/M/000' },
    });
    sarra = await prisma.member.findFirstOrThrow({
      where: { companyId: medianet.id, firstName: 'Sarra', active: true },
    });
    location = await prisma.location.create({
      data: {
        siteId: siteTunis,
        code: `D${Date.now().toString(36)}`,
        label: 'Test tableau de bord',
        capacity: 1000,
      },
    });
  });

  afterAll(async () => {
    await prisma.location.update({ where: { id: location.id }, data: { active: false } });
    await app.close();
  });

  it('the indicators move exactly like the mails (US-09: consistent)', async () => {
    const before = await indicators();

    // A: received now; B: received 10 days ago (more than 7 days); C: received 30 h ago then picked up.
    await validatedMail();
    const b = await validatedMail();
    await prisma.incomingMail.update({
      where: { id: b },
      data: { receivedAt: new Date(Date.now() - 10 * DAY) },
    });
    const c = await validatedMail();
    await prisma.incomingMail.update({
      where: { id: c },
      data: { receivedAt: new Date(Date.now() - 30 * HOUR) },
    });
    await api()
      .post('/api/pickups')
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .send({
        mailIds: [c],
        memberId: sarra.id,
        idDocumentType: 'CIN',
        idDocumentLastChars: '4821',
        signature: signaturePng(),
      })
      .expect(201);

    const after = await indicators();
    // DASH-02: A and B are waiting; B for more than 7 days.
    expect(after.pending.total - before.pending.total).toBe(2);
    expect(after.pending.over7Days - before.pending.over7Days).toBe(1);
    // DASH-01: 3 received over 30 days, including A today.
    expect(after.volume.total30Days - before.volume.total30Days).toBe(3);
    expect(
      after.volume.perDay.at(-1)!.total - before.volume.perDay.at(-1)!.total,
    ).toBeGreaterThanOrEqual(1);
    // DASH-03: one more pickup.
    expect(after.pickup.count30Days - before.pickup.count30Days).toBe(1);
  });

  it('the totals add up', async () => {
    const i = await indicators();
    const statusSum = Object.values(i.pending.byStatus).reduce((a, b) => a + b, 0);
    expect(statusSum).toBe(i.pending.total);
    expect(i.volume.perDay).toHaveLength(30);
    expect(i.volume.perDay.reduce((a, j) => a + j.total, 0)).toBe(i.volume.total30Days);
    expect(i.volume.perDay.slice(-7).reduce((a, j) => a + j.total, 0)).toBe(i.volume.total7Days);
    for (const day of i.volume.perDay) {
      expect(Object.values(day.perSite).reduce((a, b) => a + b, 0)).toBe(day.total);
    }
    expect(i.pending.curve).toHaveLength(14);
    // The last point of the curve (end of day) is the number pending now.
    expect(i.pending.curve.at(-1)!.pending).toBe(i.pending.total);
  });

  it('DASH-03: the average pickup time is the real average (in hours)', async () => {
    const i = await indicators();
    const start = new Date(Date.now() - 31 * DAY);
    const pickedUpCount = await prisma.incomingMail.findMany({
      where: { siteId: siteTunis, pickup: { dateTime: { gte: start } } },
      select: { receivedAt: true, pickup: { select: { dateTime: true } } },
    });
    expect(pickedUpCount.length).toBeGreaterThan(0);
    // The exact window starts at midnight (Tunis) 29 days ago: only those pickups are kept.
    const midnight = Date.parse(`${i.volume.perDay[0].day}T00:00:00Z`) - HOUR;
    const delays = pickedUpCount
      .filter((r) => r.pickup!.dateTime.getTime() >= midnight)
      .map((r) => (r.pickup!.dateTime.getTime() - r.receivedAt.getTime()) / HOUR);
    const expected = Math.round((delays.reduce((a, b) => a + b, 0) / delays.length) * 10) / 10;
    expect(i.pickup.averageHours).toBeCloseTo(expected, 0);
  });

  it('rights: not for the front desk; a manager only sees their site', async () => {
    await api().get('/api/dashboard').set('Authorization', `Bearer ${frontDeskTunis}`).expect(403);
    await api()
      .get(`/api/dashboard?siteId=${siteTunis}`)
      .set('Authorization', `Bearer ${managerCharguia}`)
      .expect(403);
    const withoutSite = await indicators(managerCharguia, null);
    expect(withoutSite.sites.map((s) => s.code)).toEqual(['CHA']);
  });

  it('global view: every site, comparison and inactive accounts', async () => {
    const global = await indicators(admin, null);
    expect(global.perSite.map((s) => s.code)).toEqual(['TUN', 'CHA']);
    expect(global.perSite.reduce((a, s) => a + s.pending, 0)).toBe(global.pending.total);
    expect(Array.isArray(global.toHandle.inactiveAccounts)).toBe(true);
  });
});
