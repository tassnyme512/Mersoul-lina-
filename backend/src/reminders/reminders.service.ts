import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import type { Prisma } from '../generated/prisma/client.js';
import { Channel, MailStatus, NotificationType } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { checkSiteAccess } from '../common/site-access/site-access.js';
import type { AuthUser } from '../auth/types/auth-user.js';
import { dueDate, calendarDays } from './calendar.js';

/** Mail followed by the scheduled job: validated or already reminded, not yet picked up (RG-3). */
const TRACKED_STATUSES: MailStatus[] = ['NOTIFIED', 'REMINDED'];
/** Mail still waiting for pickup (including mail proposed for return). */
const PENDING_STATUSES: MailStatus[] = ['NOTIFIED', 'REMINDED', 'TO_RETURN'];

const REMINDER_TYPES: NotificationType[] = ['REMINDER_1', 'REMINDER_2', 'MANAGER_ALERT'];

/** Default delays (specification) if a site has no settings yet. */
const DEFAULT_DELAYS = {
  reminder1Delay: 3,
  reminder2Delay: 7,
  managerAlertDelay: 10,
  returnDelay: 15,
};
type Delays = typeof DEFAULT_DELAYS;

/** Time of the daily job, in Tunis. */
export const RUN_HOUR = 6;
export const ACTION_AUDIT = 'REMINDERS_RUN';

export interface SiteReport {
  siteId: string;
  code: string;
  reminders1: number;
  reminders2: number;
  alerts: number;
  returns: number;
}

const FOR_LIST = {
  id: true,
  internalNumber: true,
  siteId: true,
  type: true,
  status: true,
  receivedAt: true,
  returnPostponedUntil: true,
  company: { select: { id: true, companyName: true } },
  member: { select: { id: true, firstName: true, lastName: true } },
  location: { select: { code: true } },
  notifications: {
    where: { type: { in: REMINDER_TYPES } },
    select: { type: true, sentAt: true, sendStatus: true },
    orderBy: { sentAt: 'asc' },
  },
} as const satisfies Prisma.IncomingMailSelect;

type TrackedMail = Prisma.IncomingMailGetPayload<{ select: typeof FOR_LIST }>;

/** Where is this mail in the reminder process? */
function step(mail: TrackedMail): 'REMINDER_1' | 'REMINDER_2' | 'ALERT' | 'TO_RETURN' | null {
  if (mail.status === 'TO_RETURN') return 'TO_RETURN';
  const types = new Set(mail.notifications.map((n) => n.type));
  if (types.has('MANAGER_ALERT')) return 'ALERT';
  if (types.has('REMINDER_2')) return 'REMINDER_2';
  if (types.has('REMINDER_1')) return 'REMINDER_1';
  return null;
}

/**
 * Automatic reminders (REL-01 to REL-05, US-08).
 * Every day at 06:00 (Tunis time), for every validated mail not yet picked up:
 * reminder at D+3 and D+7, manager alert at D+10, return proposal at D+15.
 * The delays come from the site settings (REL-05).
 */
@Injectable()
export class RemindersService {
  private readonly logger = new Logger(RemindersService.name);
  private runInProgress = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  /** The scheduled job (REL-01). */
  @Cron(`0 ${RUN_HOUR} * * *`, { name: 'relances-quotidiennes', timeZone: 'Africa/Tunis' })
  async runDaily() {
    const reports = await this.run(null, null);
    this.logger.log(`Today's reminders: ${JSON.stringify(reports)}`);
  }

  /**
   * Goes through the pending mail and applies the delays.
   * @param siteIds sites to process (null: every site)
   * @param userId who started it by hand (null: the scheduled job)
   */
  async run(siteIds: string[] | null, userId: string | null): Promise<SiteReport[]> {
    // Two runs at the same time would send the same reminders twice.
    if (this.runInProgress) {
      throw new ConflictException(
        'Les relances sont déjà en cours de traitement. Réessayez dans un instant.',
      );
    }
    this.runInProgress = true;
    try {
      const sites = await this.prisma.site.findMany({
        where: siteIds ? { id: { in: siteIds } } : {},
        include: { settings: true },
        orderBy: { code: 'asc' },
      });
      // Run id: used to add up the reports of its sites afterwards, and only those.
      const runId = randomUUID();
      const reports: SiteReport[] = [];
      for (const site of sites) {
        reports.push(
          await this.runForSite(site.id, site.code, site.settings ?? DEFAULT_DELAYS, userId, runId),
        );
      }
      return reports;
    } finally {
      this.runInProgress = false;
    }
  }

  private async runForSite(
    siteId: string,
    code: string,
    delays: Delays,
    userId: string | null,
    runId: string,
  ): Promise<SiteReport> {
    const now = new Date();
    const report: SiteReport = {
      siteId,
      code,
      reminders1: 0,
      reminders2: 0,
      alerts: 0,
      returns: 0,
    };
    const returnNumbers: string[] = [];
    const send: string[] = [];

    const [mails, managers] = await Promise.all([
      this.prisma.incomingMail.findMany({
        where: { siteId, status: { in: TRACKED_STATUSES }, pickupId: null },
        select: {
          ...FOR_LIST,
          member: { select: { id: true, firstName: true, lastName: true, email: true } },
          company: { select: { id: true, companyName: true, email: true } },
        },
      }),
      this.prisma.user.findMany({
        where: { role: 'MANAGER', active: true, sites: { some: { id: siteId } } },
        select: { email: true },
      }),
    ]);

    for (const mail of mails) {
      const days = calendarDays(mail.receivedAt, now);
      const types = new Set(mail.notifications.map((n) => n.type));

      // D+15: return proposed to the manager (unless they chose to keep the mail a few more days).
      const postponed = mail.returnPostponedUntil && mail.returnPostponedUntil > now;
      if (days >= delays.returnDelay && !postponed) {
        const moved = await this.prisma.incomingMail.updateMany({
          where: { id: mail.id, status: { in: TRACKED_STATUSES }, pickupId: null },
          data: { status: 'TO_RETURN', returnPostponedUntil: null },
        });
        if (moved.count === 1) {
          report.returns++;
          returnNumbers.push(mail.internalNumber);
        }
        continue;
      }

      // D+10: alert to every manager of the site, only once per mail.
      if (days >= delays.managerAlertDelay && !types.has('MANAGER_ALERT') && managers.length > 0) {
        for (const manager of managers) {
          send.push(
            await this.createNotification(mail.id, NotificationType.MANAGER_ALERT, manager.email),
          );
        }
        report.alerts++;
      }

      // D+7 then D+3: a single reminder per day, the most advanced missing one
      // (if the job did not run for a few days, we do not send two emails at once).
      const recipientEmail = mail.member?.email ?? mail.company.email;
      let reminder: NotificationType | null = null;
      if (days >= delays.reminder2Delay && !types.has('REMINDER_2'))
        reminder = NotificationType.REMINDER_2;
      else if (
        days >= delays.reminder1Delay &&
        !types.has('REMINDER_1') &&
        !types.has('REMINDER_2')
      )
        reminder = NotificationType.REMINDER_1;
      if (reminder) {
        send.push(await this.createNotification(mail.id, reminder, recipientEmail));
        await this.prisma.incomingMail.update({
          where: { id: mail.id },
          data: { status: 'REMINDED' },
        });
        if (reminder === NotificationType.REMINDER_1) report.reminders1++;
        else report.reminders2++;
      }
    }

    for (const id of send) {
      this.notifications.sendInBackground(id);
    }

    // RG-2: changes made by the system are logged, like those made by people.
    await this.audit.save({
      action: ACTION_AUDIT,
      entity: 'Site',
      entityId: siteId,
      siteId,
      userId,
      valuesAfter: {
        runId,
        trigger: userId ? 'MANUAL' : 'SCHEDULED',
        reminders1: report.reminders1,
        reminders2: report.reminders2,
        alerts: report.alerts,
        returns: report.returns,
        mailsToReturn: returnNumbers,
      },
    });
    return report;
  }

  private async createNotification(mailId: string, type: NotificationType, recipientEmail: string) {
    const notification = await this.prisma.notification.create({
      data: { mailId, channel: Channel.EMAIL, type, recipientEmail },
    });
    return notification.id;
  }

  /** The sites the request is about (one specific site, or all of the user's sites). */
  private async requestedSites(user: AuthUser, siteId?: string): Promise<string[]> {
    if (siteId) {
      checkSiteAccess(user, siteId);
      return [siteId];
    }
    const sites = await this.prisma.site.findMany({
      where: user.role === 'SUPER_ADMIN' ? {} : { id: { in: user.siteIds } },
      select: { id: true },
    });
    return sites.map((s) => s.id);
  }

  private async siteDelays(siteIds: string[]): Promise<Map<string, Delays>> {
    const settings = await this.prisma.siteSettings.findMany({
      where: { siteId: { in: siteIds } },
    });
    const delays = new Map<string, Delays>(siteIds.map((id) => [id, DEFAULT_DELAYS]));
    for (const p of settings) delays.set(p.siteId, p);
    return delays;
  }

  /** Manual run ("Run now" button) on the user's sites. */
  async runNow(user: AuthUser, siteId?: string) {
    return this.run(await this.requestedSites(user, siteId), user.id);
  }

  /** The 4 cards of the screen, the last run and the delays. */
  async summary(user: AuthUser, siteId?: string) {
    const siteIds = await this.requestedSites(user, siteId);
    const mails = await this.prisma.incomingMail.findMany({
      where: { siteId: { in: siteIds }, status: { in: PENDING_STATUSES }, pickupId: null },
      select: FOR_LIST,
    });
    const steps = { reminder1: 0, reminder2: 0, alert: 0, toReturn: 0 };
    for (const mail of mails) {
      const e = step(mail);
      if (e === 'REMINDER_1') steps.reminder1++;
      else if (e === 'REMINDER_2') steps.reminder2++;
      else if (e === 'ALERT') steps.alert++;
      else if (e === 'TO_RETURN') steps.toReturn++;
    }

    const lastRun = await this.lastRun(siteIds);

    const delays = siteIds.length === 1 ? (await this.siteDelays(siteIds)).get(siteIds[0])! : null;
    return {
      steps,
      lastRun,
      nextRun: nextRun(),
      runHour: RUN_HOUR,
      delays: delays && {
        reminder1Delay: delays.reminder1Delay,
        reminder2Delay: delays.reminder2Delay,
        managerAlertDelay: delays.managerAlertDelay,
        returnDelay: delays.returnDelay,
      },
    };
  }

  /** Last run on these sites: we add up the reports of the sites processed in the same run. */
  async lastRun(siteIds: string[]) {
    const last = await this.prisma.auditLog.findFirst({
      where: { action: ACTION_AUDIT, siteId: { in: siteIds } },
      orderBy: { dateTime: 'desc' },
    });
    if (!last) return null;

    const runId = (last.valuesAfter as Record<string, unknown> | null)?.runId;
    const sameRun = runId
      ? await this.prisma.auditLog.findMany({
          where: {
            action: ACTION_AUDIT,
            siteId: { in: siteIds },
            valuesAfter: { path: ['runId'], equals: runId as string },
          },
        })
      : [last];
    const total = { reminders: 0, alerts: 0, returns: 0 };
    for (const entry of sameRun) {
      const v = (entry.valuesAfter ?? {}) as Record<string, number>;
      total.reminders += (v.reminders1 ?? 0) + (v.reminders2 ?? 0);
      total.alerts += v.alerts ?? 0;
      total.returns += v.returns ?? 0;
    }
    const values = (last.valuesAfter ?? {}) as Record<string, unknown>;
    return {
      date: last.dateTime,
      manual: values.trigger === 'MANUAL',
      ...total,
    };
  }

  /** "Active reminders": mail reminded at least once, with the next step. */
  async inProgress(user: AuthUser, siteId?: string) {
    const siteIds = await this.requestedSites(user, siteId);
    const [mails, delays] = await Promise.all([
      this.prisma.incomingMail.findMany({
        where: {
          siteId: { in: siteIds },
          status: { in: TRACKED_STATUSES },
          pickupId: null,
          notifications: { some: { type: { in: REMINDER_TYPES } } },
        },
        select: FOR_LIST,
        orderBy: { receivedAt: 'asc' },
        take: 200,
      }),
      this.siteDelays(siteIds),
    ]);
    return mails.map((mail) => {
      const d = delays.get(mail.siteId)!;
      const e = step(mail);
      const last = mail.notifications.at(-1) ?? null;
      const next =
        e === 'REMINDER_1'
          ? {
              label: `J+${d.reminder2Delay}`,
              date: dueDate(mail.receivedAt, d.reminder2Delay),
            }
          : e === 'REMINDER_2'
            ? {
                label: `Alerte J+${d.managerAlertDelay}`,
                date: dueDate(mail.receivedAt, d.managerAlertDelay),
              }
            : mail.returnPostponedUntil
              ? {
                  label: 'Retour reporté',
                  date: mail.returnPostponedUntil.toISOString().slice(0, 10),
                }
              : {
                  label: `Retour J+${d.returnDelay}`,
                  date: dueDate(mail.receivedAt, d.returnDelay),
                };
      return {
        ...mail,
        days: calendarDays(mail.receivedAt),
        step: e,
        lastAction: last && { type: last.type, date: last.sentAt },
        nextStep: next,
      };
    });
  }

  /** "Returns to validate": mail at D+15 and later, waiting for the manager's decision (REL-04). */
  async returns(user: AuthUser, siteId?: string) {
    const siteIds = await this.requestedSites(user, siteId);
    const mails = await this.prisma.incomingMail.findMany({
      where: { siteId: { in: siteIds }, status: 'TO_RETURN', pickupId: null },
      select: FOR_LIST,
      orderBy: { receivedAt: 'asc' },
    });
    return mails.map((mail) => ({
      ...mail,
      days: calendarDays(mail.receivedAt),
      reminders: mail.notifications.filter((n) => n.type !== 'MANAGER_ALERT').length,
      alert: mail.notifications.some((n) => n.type === 'MANAGER_ALERT'),
    }));
  }

  /** "Remind" button: an immediate reminder to the recipient, on top of the automatic schedule. */
  async remind(user: AuthUser, mailId: string) {
    const mail = await this.loadPending(user, mailId);
    const alreadyReminded = mail.notifications.some((n) => n.type === 'REMINDER_1');
    const id = await this.createNotification(
      mailId,
      alreadyReminded ? NotificationType.REMINDER_2 : NotificationType.REMINDER_1,
      mail.member?.email ?? mail.company.email,
    );
    if (mail.status === 'NOTIFIED') {
      await this.prisma.incomingMail.update({
        where: { id: mailId },
        data: { status: 'REMINDED' },
      });
    }
    await this.notifications.send(id);
    return this.notifications.find(user, id);
  }

  /** "Confirm the return" (REL-04): the mail goes back to the sender. It can no longer be picked up. */
  async confirmReturn(user: AuthUser, mailId: string) {
    const mail = await this.loadPending(user, mailId);
    if (mail.status !== 'TO_RETURN') {
      throw new BadRequestException("Ce courrier n'est pas proposé au retour.");
    }
    this.audit.rememberBefore({ status: mail.status });
    await this.prisma.$transaction([
      this.prisma.incomingMail.update({
        where: { id: mailId },
        data: { status: 'RETURNED' },
      }),
      // The QR code can no longer be used.
      this.prisma.pickupCode.updateMany({
        where: { mailId, used: false },
        data: { used: true, usedAt: new Date() },
      }),
    ]);
    return {
      id: mailId,
      siteId: mail.siteId,
      internalNumber: mail.internalNumber,
      status: 'RETURNED',
    };
  }

  /** "Keep N more days": the mail is "reminded" again; the return will be proposed again on that date. */
  async postpone(user: AuthUser, mailId: string, days: number) {
    const mail = await this.loadPending(user, mailId);
    if (mail.status !== 'TO_RETURN') {
      throw new BadRequestException("Ce courrier n'est pas proposé au retour.");
    }
    this.audit.rememberBefore({
      status: mail.status,
      returnPostponedUntil: mail.returnPostponedUntil,
    });
    const until = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    await this.prisma.incomingMail.update({
      where: { id: mailId },
      data: { status: 'REMINDED', returnPostponedUntil: until },
    });
    return {
      id: mailId,
      siteId: mail.siteId,
      internalNumber: mail.internalNumber,
      status: 'REMINDED',
      returnPostponedUntil: until,
    };
  }

  private async loadPending(user: AuthUser, mailId: string) {
    const mail = await this.prisma.incomingMail.findUnique({
      where: { id: mailId },
      select: {
        ...FOR_LIST,
        member: { select: { id: true, firstName: true, lastName: true, email: true } },
        company: { select: { id: true, companyName: true, email: true } },
      },
    });
    if (!mail) throw new NotFoundException('Courrier introuvable.');
    checkSiteAccess(user, mail.siteId);
    if (!PENDING_STATUSES.includes(mail.status)) {
      throw new BadRequestException(`Le courrier ${mail.internalNumber} n'attend plus de retrait.`);
    }
    return mail;
  }
}

/** Next run: today at 06:00 (Tunis) if it has not passed yet, otherwise tomorrow. */
export function nextRun(now: Date = new Date()): Date {
  // Tunis is UTC+1 all year round (no daylight saving): 06:00 in Tunis = 05:00 UTC.
  const next = new Date(now);
  next.setUTCHours(RUN_HOUR - 1, 0, 0, 0);
  if (next <= now) next.setUTCDate(next.getUTCDate() + 1);
  return next;
}
