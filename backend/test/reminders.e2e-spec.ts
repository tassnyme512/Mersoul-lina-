/**
 * End-to-end tests of the reminders (REL-01 to REL-05, US-08, RG-2, RG-3).
 * To "age" a mail, its received date is moved back directly in the database.
 * The email server and the S3 storage are replaced by in-memory versions.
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
import { MailService, type Email } from '../src/mail/mail.service.js';

const PASSWORD = 'Mersoullina@2026';
const DAY = 24 * 60 * 60 * 1000;

class InMemoryStorage {
  async onModuleInit() {}
  async save() {}
  async read() {
    return { stream: Readable.from(Buffer.alloc(0)), contentType: 'image/png', size: 0 };
  }
}

class Mailbox {
  received: Email[] = [];
  async send(email: Email) {
    this.received.push(email);
  }
}

describe('Automatic reminders (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const box = new Mailbox();
  let frontDeskTunis: string;
  let frontDeskCharguia: string;
  let managerTunis: string;
  let managerCharguia: string;
  let siteTunis: string;
  let siteCharguia: string;
  let medianet: { id: string; email: string };
  let sarra: { id: string; email: string };
  let keef: { id: string };
  let locationTunis: { id: string };
  let locationCharguia: { id: string };

  const api = () => request(app.getHttpServer());
  const token = async (email: string) =>
    (await api().post('/api/auth/login').send({ email, password: PASSWORD })).body
      .accessToken as string;
  const wait = (ms = 300) => new Promise((r) => setTimeout(r, ms));

  /** Validated mail, received `days` days ago. */
  async function agedMail(
    days: number,
    options: { charguia?: boolean; forCompany?: boolean } = {},
  ) {
    const charguia = options.charguia ?? false;
    const creation = await api()
      .post('/api/mails')
      .set('Authorization', `Bearer ${charguia ? frontDeskCharguia : frontDeskTunis}`)
      .send({
        siteId: charguia ? siteCharguia : siteTunis,
        type: 'PARCEL',
        companyId: charguia ? keef.id : medianet.id,
        memberId: charguia || options.forCompany ? undefined : sarra.id,
        locationId: charguia ? locationCharguia.id : locationTunis.id,
      })
      .expect(201);
    const id = creation.body.id as string;
    await api()
      .post(`/api/mails/${id}/validate`)
      .set('Authorization', `Bearer ${charguia ? frontDeskCharguia : frontDeskTunis}`)
      .expect(200);
    await prisma.incomingMail.update({
      where: { id },
      data: { receivedAt: new Date(Date.now() - days * DAY) },
    });
    await wait(100); // the arrival email goes out in the background
    return { id, number: creation.body.internalNumber as string };
  }

  const run = (site: string, qui = managerTunis) =>
    api()
      .post(`/api/reminders/run?siteId=${site}`)
      .set('Authorization', `Bearer ${qui}`)
      .expect(200);

  const types = async (mailId: string) =>
    (await prisma.notification.findMany({ where: { mailId }, orderBy: { sentAt: 'asc' } })).map(
      (n) => n.type,
    );
  const status = async (mailId: string) =>
    (await prisma.incomingMail.findUniqueOrThrow({ where: { id: mailId } })).status;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(StorageService)
      .useValue(new InMemoryStorage())
      .overrideProvider(MailService)
      .useValue(box)
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    frontDeskTunis = await token('accueil.tunis@startupvillage.tn');
    frontDeskCharguia = await token('accueil.charguia@startupvillage.tn');
    managerTunis = await token('manager.tunis@startupvillage.tn');
    managerCharguia = await token('manager.charguia@startupvillage.tn');
    siteTunis = (await prisma.site.findUniqueOrThrow({ where: { code: 'TUN' } })).id;
    siteCharguia = (await prisma.site.findUniqueOrThrow({ where: { code: 'CHA' } })).id;
    medianet = await prisma.company.findUniqueOrThrow({
      where: { taxId: '1234567A/A/M/000' },
    });
    keef = await prisma.company.findUniqueOrThrow({
      where: { taxId: '4567890D/A/M/000' },
    });
    sarra = await prisma.member.findFirstOrThrow({
      where: { companyId: medianet.id, firstName: 'Sarra', active: true },
    });
    const suffix = Date.now().toString(36);
    locationTunis = await prisma.location.create({
      data: { siteId: siteTunis, code: `L${suffix}`, label: 'Test relances', capacity: 1000 },
    });
    locationCharguia = await prisma.location.create({
      data: { siteId: siteCharguia, code: `L${suffix}`, label: 'Test relances', capacity: 1000 },
    });
  });

  afterAll(async () => {
    await prisma.location.updateMany({
      where: { id: { in: [locationTunis.id, locationCharguia.id] } },
      data: { active: false },
    });
    // La Charguia delays reset to default (changed in one test).
    await prisma.siteSettings.update({
      where: { siteId: siteCharguia },
      data: { reminder1Delay: 3, reminder2Delay: 7, managerAlertDelay: 10, returnDelay: 15 },
    });
    await app.close();
  });

  it('D+3: first reminder to the recipient, only once (REL-02)', async () => {
    const { id, number } = await agedMail(3);
    await run(siteTunis);
    expect(await types(id)).toEqual(['ARRIVAL', 'REMINDER_1']);
    expect(await status(id)).toBe('REMINDED');

    await wait();
    const email = box.received.find(
      (e) => e.to === sarra.email && e.subject.includes(number) && e.subject.startsWith('Rappel'),
    );
    expect(email).toBeDefined();
    expect(email!.subject).toContain('depuis 3 jours');
    expect(email!.attachments!.some((p) => p.cid === 'qr-retrait')).toBe(true);

    // A second run on the same day sends nothing more.
    await run(siteTunis);
    expect(await types(id)).toEqual(['ARRIVAL', 'REMINDER_1']);
  });

  it('D+2: nothing (no reminder yet)', async () => {
    const { id } = await agedMail(2);
    await run(siteTunis);
    expect(await types(id)).toEqual(['ARRIVAL']);
    expect(await status(id)).toBe('NOTIFIED');
  });

  it('D+8 without a reminder (job stopped for a few days): only the 2nd reminder, not two emails', async () => {
    const { id, number } = await agedMail(8);
    await run(siteTunis);
    expect(await types(id)).toEqual(['ARRIVAL', 'REMINDER_2']);
    await wait();
    const email = box.received.find(
      (e) => e.subject.includes(number) && e.subject.startsWith('Dernier rappel'),
    );
    expect(email!.html).toContain("retourné à l'expéditeur");
  });

  it('D+10: alert to the site managers, on top of the reminder (REL-03)', async () => {
    const { id, number } = await agedMail(10);
    await run(siteTunis);
    const notifications = await prisma.notification.findMany({
      where: { mailId: id, type: 'MANAGER_ALERT' },
    });
    expect(notifications.map((n) => n.recipientEmail)).toContain('manager.tunis@startupvillage.tn');
    await wait();
    const alert = box.received.find(
      (e) =>
        e.to === 'manager.tunis@startupvillage.tn' &&
        e.subject === `Alerte : ${number} non retiré depuis 10 jours`,
    );
    expect(alert).toBeDefined();
    expect(alert!.html).toContain('/reminders');
  });

  it('D+15: proposed for return, then "Keep 5 days", then "Confirm the return" (REL-04)', async () => {
    const { id } = await agedMail(15);
    await run(siteTunis);
    expect(await status(id)).toBe('TO_RETURN');

    const returns = await api()
      .get(`/api/reminders/returns?siteId=${siteTunis}`)
      .set('Authorization', `Bearer ${managerTunis}`)
      .expect(200);
    const row = returns.body.find((c: { id: string }) => c.id === id);
    expect(row).toMatchObject({ days: 15, status: 'TO_RETURN' });

    // Keep 5 more days: back to "reminded", and the job does not propose it again right away.
    const report = await api()
      .post(`/api/reminders/mails/${id}/postpone`)
      .set('Authorization', `Bearer ${managerTunis}`)
      .send({ days: 5 })
      .expect(200);
    expect(report.body.status).toBe('REMINDED');
    await run(siteTunis);
    expect(await status(id)).toBe('REMINDED');

    // The postponement has passed: return proposed again.
    await prisma.incomingMail.update({
      where: { id },
      data: { returnPostponedUntil: new Date(Date.now() - DAY) },
    });
    await run(siteTunis);
    expect(await status(id)).toBe('TO_RETURN');

    await api()
      .post(`/api/reminders/mails/${id}/confirm-return`)
      .set('Authorization', `Bearer ${managerTunis}`)
      .expect(200);
    expect(await status(id)).toBe('RETURNED');
    const code = await prisma.pickupCode.findUniqueOrThrow({ where: { mailId: id } });
    expect(code.used).toBe(true);

    // Logged, with the previous status (RG-2).
    const auditLogs = await prisma.auditLog.findFirst({
      where: { entityId: id, action: 'RETURN_VALIDATION' },
      orderBy: { dateTime: 'desc' },
    });
    expect(auditLogs?.valuesBefore).toMatchObject({ status: 'TO_RETURN' });
  });

  it('RG-3: a picked-up mail no longer receives anything', async () => {
    const { id } = await agedMail(9);
    await prisma.incomingMail.update({ where: { id }, data: { status: 'PICKED_UP' } });
    await run(siteTunis);
    expect(await types(id)).toEqual(['ARRIVAL']);
  });

  it('mail for the whole company: the reminder goes to the company email', async () => {
    const { id } = await agedMail(3, { forCompany: true });
    await run(siteTunis);
    const reminder = await prisma.notification.findFirstOrThrow({
      where: { mailId: id, type: 'REMINDER_1' },
    });
    expect(reminder.recipientEmail).toBe(medianet.email);
  });

  it('REL-05: each site has its own delays', async () => {
    await prisma.siteSettings.update({
      where: { siteId: siteCharguia },
      data: { reminder1Delay: 1, reminder2Delay: 2, managerAlertDelay: 3, returnDelay: 4 },
    });
    const { id } = await agedMail(1, { charguia: true });
    await run(siteCharguia, managerCharguia);
    expect(await types(id)).toEqual(['ARRIVAL', 'REMINDER_1']);

    // The same age in Tunis (3-day delay): nothing.
    const tunis = await agedMail(1);
    await run(siteTunis);
    expect(await types(tunis.id)).toEqual(['ARRIVAL']);
  });

  it('summary: steps, last run and site delays', async () => {
    await agedMail(3);
    const runResult = await run(siteTunis);
    const [report] = runResult.body as { reminders1: number; reminders2: number; alerts: number }[];
    const res = await api()
      .get(`/api/reminders/summary?siteId=${siteTunis}`)
      .set('Authorization', `Bearer ${managerTunis}`)
      .expect(200);
    expect(res.body.steps.reminder1).toBeGreaterThanOrEqual(1);
    // The last run only adds up this run, not the previous ones.
    expect(res.body.lastRun).toMatchObject({
      manual: true,
      reminders: report.reminders1 + report.reminders2,
      alerts: report.alerts,
    });
    expect(res.body.delays).toEqual({
      reminder1Delay: 3,
      reminder2Delay: 7,
      managerAlertDelay: 10,
      returnDelay: 15,
    });
    expect(new Date(res.body.nextRun).getUTCHours()).toBe(5); // 06:00 in Tunis

    const inProgress = await api()
      .get(`/api/reminders/in-progress?siteId=${siteTunis}`)
      .set('Authorization', `Bearer ${managerTunis}`)
      .expect(200);
    const row = inProgress.body.find((c: { step: string }) => c.step === 'REMINDER_1');
    expect(row.nextStep.label).toBe('J+7');
  });

  it('"Remind": immediate reminder, the mail becomes "reminded"', async () => {
    const { id, number } = await agedMail(1);
    await api()
      .post(`/api/reminders/mails/${id}/remind`)
      .set('Authorization', `Bearer ${managerTunis}`)
      .expect(200);
    expect(await status(id)).toBe('REMINDED');
    expect(
      box.received.some((e) => e.subject.includes(number) && e.subject.startsWith('Rappel')),
    ).toBe(true);
  });

  it("rights: not for the front desk; a manager cannot touch another site's mail", async () => {
    await api()
      .get('/api/reminders/summary')
      .set('Authorization', `Bearer ${frontDeskTunis}`)
      .expect(403);
    const { id } = await agedMail(15);
    await run(siteTunis);
    await api()
      .post(`/api/reminders/mails/${id}/confirm-return`)
      .set('Authorization', `Bearer ${managerCharguia}`)
      .expect(403);
    await api()
      .post(`/api/reminders/run?siteId=${siteTunis}`)
      .set('Authorization', `Bearer ${managerCharguia}`)
      .expect(403);
  });
});
