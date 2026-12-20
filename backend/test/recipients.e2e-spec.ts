/**
 * End-to-end tests of the recipient typed at the front desk (new person, person who changed company)
 * and of the "Startup Village" company of each site.
 * Prerequisites: database with migrations and test data (npm run db:migrate, npm run db:seed).
 */
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/configure-app.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { MailService } from '../src/mail/mail.service.js';

const PASSWORD = 'Mersoullina@2026';

describe('Recipient typed at the front desk (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let frontDesk: string;
  let siteTunis: string;
  let locationId: string;
  let hostId: string;
  let clients: { id: string }[];
  const stamp = Date.now();

  const api = () => request(app.getHttpServer());
  const newMail = (body: object) =>
    api()
      .post('/api/mails')
      .set('Authorization', `Bearer ${frontDesk}`)
      .send({ siteId: siteTunis, type: 'LETTER', locationId, ...body });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailService)
      .useValue({ send: async () => undefined })
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    frontDesk = (
      await api()
        .post('/api/auth/login')
        .send({ email: 'accueil.tunis@startupvillage.tn', password: PASSWORD })
        .expect(200)
    ).body.accessToken;
    siteTunis = (await prisma.site.findUniqueOrThrow({ where: { code: 'TUN' } })).id;
    hostId = (await prisma.company.findFirstOrThrow({ where: { siteId: siteTunis, isHost: true } }))
      .id;
    clients = await prisma.company.findMany({
      where: { siteId: siteTunis, isHost: false, active: true },
      take: 2,
      orderBy: { companyName: 'asc' },
    });
    // The emptiest location, so the capacity rule never gets in the way.
    const locations = await prisma.location.findMany({
      where: { siteId: siteTunis, active: true },
      include: { _count: { select: { mails: true } } },
    });
    locationId = locations.sort((a, b) => a._count.mails - b._count.mails)[0].id;
  });

  afterAll(async () => {
    await app.close();
  });

  it('each site has its own "Startup Village" company, listed first', async () => {
    const res = await api()
      .get(`/api/companies?siteId=${siteTunis}`)
      .set('Authorization', `Bearer ${frontDesk}`)
      .expect(200);
    expect(res.body.elements[0]).toMatchObject({ companyName: 'Startup Village', isHost: true });
  });

  it('an unknown email creates the member in the chosen company', async () => {
    const email = `ines.${stamp}@example.com`;
    const res = await newMail({
      companyId: clients[0].id,
      recipient: { email: email.toUpperCase(), firstName: ' Ines ', lastName: 'Kammoun' },
    }).expect(201);
    expect(res.body.member).toMatchObject({ email, firstName: 'Ines', lastName: 'Kammoun' });
    expect(res.body.company.id).toBe(clients[0].id);
    const log = await prisma.auditLog.findFirst({
      where: { action: 'MEMBER_CREATED', entityId: res.body.member.id },
    });
    expect(log).not.toBeNull();
  });

  it('the same email in the same company reuses the member', async () => {
    const email = `ines.${stamp}@example.com`;
    const first = await prisma.member.findFirstOrThrow({ where: { email } });
    const res = await newMail({
      companyId: clients[0].id,
      recipient: { email, firstName: 'Ines', lastName: 'Kammoun' },
    }).expect(201);
    expect(res.body.member.id).toBe(first.id);
    expect(await prisma.member.count({ where: { email } })).toBe(1);
  });

  it('a person who changed company is moved, their earlier mail keeps its company', async () => {
    const email = `ines.${stamp}@example.com`;
    const earlier = await prisma.incomingMail.findFirstOrThrow({ where: { member: { email } } });
    const res = await newMail({
      companyId: clients[1].id,
      recipient: { email, firstName: 'Ines', lastName: 'Kammoun' },
    }).expect(201);
    const member = await prisma.member.findFirstOrThrow({ where: { email } });
    expect(member.companyId).toBe(clients[1].id);
    expect(res.body.member.id).toBe(member.id);
    const kept = await prisma.incomingMail.findUniqueOrThrow({ where: { id: earlier.id } });
    expect(kept.companyId).toBe(clients[0].id);
    expect(
      await prisma.auditLog.count({ where: { action: 'MEMBER_MOVED', entityId: member.id } }),
    ).toBe(1);
  });

  it('mail can be addressed to someone of the Startup Village team', async () => {
    const res = await newMail({
      companyId: hostId,
      recipient: { email: `manager.${stamp}@example.com`, firstName: 'Nadia', lastName: 'K' },
    }).expect(201);
    expect(res.body.company).toMatchObject({ id: hostId, companyName: 'Startup Village' });
  });

  it('refuses a member id and a typed recipient together, or an invalid email', async () => {
    const member = await prisma.member.findFirstOrThrow({ where: { companyId: clients[0].id } });
    await newMail({
      companyId: clients[0].id,
      memberId: member.id,
      recipient: { email: 'a@b.tn', firstName: 'A', lastName: 'B' },
    }).expect(400);
    await newMail({
      companyId: clients[0].id,
      recipient: { email: 'pas-un-email', firstName: 'A', lastName: 'B' },
    }).expect(400);
  });
});
