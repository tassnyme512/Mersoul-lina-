/**
 * End-to-end tests of a carrier added from the front desk and of the driver's phone number
 * (incoming and outgoing mail).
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

describe('Carrier added at the front desk, driver phone (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let frontDesk: string;
  let manager: string;
  let siteTunis: string;
  let companyId: string;
  let locationId: string;
  const name = `Livraison Express ${Date.now()}`;

  const api = () => request(app.getHttpServer());
  const login = async (email: string) =>
    (await api().post('/api/auth/login').send({ email, password: PASSWORD }).expect(200)).body
      .accessToken as string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailService)
      .useValue({ send: async () => undefined })
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    frontDesk = await login('accueil.tunis@startupvillage.tn');
    manager = await login('manager.tunis@startupvillage.tn');
    siteTunis = (await prisma.site.findUniqueOrThrow({ where: { code: 'TUN' } })).id;
    companyId = (
      await prisma.company.findFirstOrThrow({
        where: { siteId: siteTunis, isHost: false, active: true },
      })
    ).id;
    const locations = await prisma.location.findMany({
      where: { siteId: siteTunis, active: true },
      include: { _count: { select: { mails: true } } },
    });
    locationId = locations.sort((a, b) => a._count.mails - b._count.mails)[0].id;
  });

  afterAll(async () => {
    await app.close();
  });

  it('the front desk adds a carrier; the same name again returns it instead of a duplicate', async () => {
    const created = await api()
      .post('/api/carriers')
      .set('Authorization', `Bearer ${frontDesk}`)
      .send({ name: `  ${name}  ` })
      .expect(201);
    expect(created.body.name).toBe(name);

    const again = await api()
      .post('/api/carriers')
      .set('Authorization', `Bearer ${manager}`)
      .send({ name: name.toUpperCase() })
      .expect(201);
    expect(again.body.id).toBe(created.body.id);
    expect(
      await prisma.carrier.count({ where: { name: { equals: name, mode: 'insensitive' } } }),
    ).toBe(1);
  });

  it('a deactivated carrier added again is reactivated', async () => {
    const carrier = await prisma.carrier.findFirstOrThrow({ where: { name } });
    await prisma.carrier.update({ where: { id: carrier.id }, data: { active: false } });
    const res = await api()
      .post('/api/carriers')
      .set('Authorization', `Bearer ${frontDesk}`)
      .send({ name })
      .expect(201);
    expect(res.body).toMatchObject({ id: carrier.id, active: true });
  });

  it('refuses a name made of spaces', async () => {
    await api()
      .post('/api/carriers')
      .set('Authorization', `Bearer ${frontDesk}`)
      .send({ name: '     ' })
      .expect(400);
  });

  it('keeps the driver phone of an incoming mail, trimmed', async () => {
    const carrier = await prisma.carrier.findFirstOrThrow({ where: { name } });
    const res = await api()
      .post('/api/mails')
      .set('Authorization', `Bearer ${frontDesk}`)
      .send({
        siteId: siteTunis,
        type: 'LETTER',
        companyId,
        locationId,
        carrierId: carrier.id,
        driverPhone: '  22 333 444 ',
      })
      .expect(201);
    expect(res.body.driverPhone).toBe('22 333 444');
  });

  it('keeps the driver phone of an outgoing mail; empty becomes null', async () => {
    const withPhone = await api()
      .post('/api/outgoing-mails')
      .set('Authorization', `Bearer ${frontDesk}`)
      .send({
        siteId: siteTunis,
        companyId,
        recipient: 'Cabinet Haddad',
        address: '12 rue de la Liberté, 3000 Sfax',
        driverPhone: '+216 98 765 432',
      })
      .expect(201);
    expect(withPhone.body.driverPhone).toBe('+216 98 765 432');

    const empty = await api()
      .post('/api/outgoing-mails')
      .set('Authorization', `Bearer ${frontDesk}`)
      .send({
        siteId: siteTunis,
        companyId,
        recipient: 'Cabinet Haddad',
        address: '12 rue de la Liberté, 3000 Sfax',
        driverPhone: '   ',
      })
      .expect(201);
    expect(empty.body.driverPhone).toBeNull();
  });

  it('refuses a driver phone longer than 30 characters', async () => {
    await api()
      .post('/api/mails')
      .set('Authorization', `Bearer ${frontDesk}`)
      .send({
        siteId: siteTunis,
        type: 'LETTER',
        companyId,
        locationId,
        driverPhone: '1'.repeat(31),
      })
      .expect(400);
  });
});
