import { Injectable } from '@nestjs/common';
import { MailStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { checkSiteAccess } from '../common/site-access/site-access.js';
import type { AuthUser } from '../auth/types/auth-user.js';
import { RemindersService } from '../reminders/reminders.service.js';
import { tunisDate, calendarDays } from '../reminders/calendar.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

/** A "pending" mail is still at the front desk: received, notified, reminded or proposed for return. */
const PENDING_STATUSES: MailStatus[] = ['RECEIVED', 'NOTIFIED', 'REMINDED', 'TO_RETURN'];
/** DASH-02: "pending for more than seven days". */
const AGE_THRESHOLD = 7;
/** Share of mail older than 7 days from which a site is flagged "to watch". */
const MONITORING_THRESHOLD = 0.25;
const DEFAULT_DELAYS = {
  reminder1Delay: 3,
  reminder2Delay: 7,
  managerAlertDelay: 10,
  returnDelay: 15,
};

/** The last N days (Tunis time), oldest first: ['2026-11-15', …, '2026-12-14']. */
function lastDays(count: number, now: Date): string[] {
  const today = Date.parse(`${tunisDate(now)}T00:00:00Z`);
  return Array.from({ length: count }, (_, i) =>
    new Date(today - (count - 1 - i) * DAY_MS).toISOString().slice(0, 10),
  );
}

/** End of a day in Tunis (UTC+1, no daylight saving): 23:59:59.999 in Tunis = 22:59:59.999 UTC. */
function endOfDay(day: string): Date {
  return new Date(Date.parse(`${day}T23:59:59.999Z`) - HOUR_MS);
}

function average(values: number[]): number | null {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

const round1 = (value: number | null) => (value === null ? null : Math.round(value * 10) / 10);

/**
 * Dashboard (DASH-01 to DASH-05, US-09): a manager for their site, the super admin for one site or all.
 * Everything is computed on demand from the mails and pickups: the figures are always up to date.
 */
@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reminders: RemindersService,
  ) {}

  async indicators(user: AuthUser, siteId?: string) {
    if (siteId) checkSiteAccess(user, siteId);
    const sites = await this.prisma.site.findMany({
      where: siteId
        ? { id: siteId }
        : user.role === 'SUPER_ADMIN'
          ? {}
          : { id: { in: user.siteIds } },
      include: { settings: true },
      // Creation order: Tunis then La Charguia (fixed colors per site in the charts).
      orderBy: { createdAt: 'asc' },
    });
    const siteIds = sites.map((s) => s.id);
    const now = new Date();
    const days30 = lastDays(30, now);
    const days14 = lastDays(14, now);
    const start30 = new Date(Date.parse(`${days30[0]}T00:00:00Z`) - HOUR_MS);
    const start60 = new Date(start30.getTime() - 30 * DAY_MS);

    const [
      pending,
      received60,
      pickups60,
      curve,
      failedNotifications,
      alerts,
      incidents30,
      agents,
    ] = await Promise.all([
      this.prisma.incomingMail.findMany({
        where: { siteId: { in: siteIds }, status: { in: PENDING_STATUSES }, pickupId: null },
        select: { siteId: true, status: true, receivedAt: true },
      }),
      this.prisma.incomingMail.findMany({
        where: { siteId: { in: siteIds }, receivedAt: { gte: start60 } },
        select: { siteId: true, receivedAt: true, companyId: true },
      }),
      // DASH-03: time between reception and pickup, for pickups of the last 60 days.
      this.prisma.incomingMail.findMany({
        where: { siteId: { in: siteIds }, pickup: { dateTime: { gte: start60 } } },
        select: { siteId: true, receivedAt: true, pickup: { select: { dateTime: true } } },
      }),
      // "Pending" curve for the last 14 days: mail still waiting,
      // plus mail picked up during the period (it was waiting before its pickup).
      this.prisma.incomingMail.findMany({
        where: {
          siteId: { in: siteIds },
          OR: [
            { status: { in: PENDING_STATUSES }, pickupId: null },
            { pickup: { dateTime: { gte: endOfDay(days14[0]) } } },
          ],
        },
        select: { siteId: true, receivedAt: true, pickup: { select: { dateTime: true } } },
      }),
      this.prisma.notification.count({
        where: { sendStatus: 'FAILED', mail: { siteId: { in: siteIds } } },
      }),
      this.prisma.incomingMail.count({
        where: {
          siteId: { in: siteIds },
          status: 'REMINDED',
          pickupId: null,
          notifications: { some: { type: 'MANAGER_ALERT' } },
        },
      }),
      this.prisma.incident.findMany({
        where: { mail: { siteId: { in: siteIds } }, declaredAt: { gte: start30 } },
        select: { mail: { select: { siteId: true } } },
      }),
      this.prisma.user.findMany({
        where: { role: 'RECEPTIONIST', active: true, sites: { some: { id: { in: siteIds } } } },
        select: { sites: { select: { id: true } } },
      }),
    ]);

    // ── DASH-02 : en attente, dont plus de 7 jours, par statut ──
    const old = (c: { receivedAt: Date }) => calendarDays(c.receivedAt, now) > AGE_THRESHOLD;
    const byStatus = { RECEIVED: 0, NOTIFIED: 0, REMINDED: 0, TO_RETURN: 0 } as Record<
      string,
      number
    >;
    for (const c of pending) byStatus[c.status]++;

    // ── DASH-01: volume received per day and per site (30 days) ──
    const received30 = received60.filter((c) => c.receivedAt >= start30);
    const volumePerDay = days30.map((day) => {
      const perSite: Record<string, number> = Object.fromEntries(sites.map((s) => [s.code, 0]));
      for (const c of received30) {
        if (tunisDate(c.receivedAt) === day) {
          const code = sites.find((s) => s.id === c.siteId)!.code;
          perSite[code]++;
        }
      }
      return { day, total: Object.values(perSite).reduce((a, b) => a + b, 0), perSite };
    });

    // ── DASH-03: average pickup time (hours), this month and the previous one ──
    const delay = (c: { receivedAt: Date; pickup: { dateTime: Date } | null }) =>
      (c.pickup!.dateTime.getTime() - c.receivedAt.getTime()) / HOUR_MS;
    const pickups30 = pickups60.filter((c) => c.pickup!.dateTime >= start30);
    const previousPickups = pickups60.filter((c) => c.pickup!.dateTime < start30);
    const delays30 = pickups30.map(delay);
    const part = (filter: (h: number) => boolean) =>
      delays30.length ? Math.round((delays30.filter(filter).length / delays30.length) * 100) : null;

    // ── "Pending" curve: number of mails at the front desk at the end of each day ──
    const pendingCurve = days14.map((day) => {
      const dayEnd = endOfDay(day);
      return {
        day,
        pending: curve.filter(
          (c) => c.receivedAt <= dayEnd && (!c.pickup || c.pickup.dateTime > dayEnd),
        ).length,
      };
    });

    // ── DASH-04: companies by volume (30 days) ──
    const volumePerCompany = new Map<string, number>();
    for (const c of received30)
      volumePerCompany.set(c.companyId, (volumePerCompany.get(c.companyId) ?? 0) + 1);
    const top = [...volumePerCompany.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const companyNames = await this.prisma.company.findMany({
      where: { id: { in: top.map(([id]) => id) } },
      select: { id: true, companyName: true },
    });
    const companies = top.map(([id, volume]) => ({
      id,
      companyName: companyNames.find((s) => s.id === id)?.companyName ?? '—',
      volume,
    }));

    // ── Site comparison (global view) ──
    const perSite = sites.map((site) => {
      const waiting = pending.filter((c) => c.siteId === site.id);
      const over7 = waiting.filter(old).length;
      const received = received30.filter((c) => c.siteId === site.id).length;
      const incidents = incidents30.filter((i) => i.mail.siteId === site.id).length;
      return {
        id: site.id,
        code: site.code,
        name: site.name,
        agents: agents.filter((a) => a.sites.some((s) => s.id === site.id)).length,
        pending: waiting.length,
        over7Days: over7,
        volume30Days: received,
        averagePickupHours: round1(
          average(pickups30.filter((c) => c.siteId === site.id).map(delay)),
        ),
        // DASH-05 (P2): incidents / mails received, over 30 days.
        incidentRate: received ? round1((incidents / received) * 100) : null,
        state:
          waiting.length && over7 / waiting.length >= MONITORING_THRESHOLD ? 'WATCH' : 'NORMAL',
        defaultDelays:
          !site.settings ||
          (Object.keys(DEFAULT_DELAYS) as (keyof typeof DEFAULT_DELAYS)[]).every(
            (key) => site.settings![key] === DEFAULT_DELAYS[key],
          ),
      };
    });

    const returnsToValidate = byStatus.TO_RETURN;
    return {
      sites: sites.map((s) => ({ id: s.id, code: s.code, name: s.name })),
      generatedAt: now,
      pending: {
        total: pending.length,
        over7Days: pending.filter(old).length,
        byStatus,
        curve: pendingCurve,
        // On the curve: difference from the day before.
        sinceYesterday:
          pendingCurve.length >= 2
            ? pendingCurve.at(-1)!.pending - pendingCurve.at(-2)!.pending
            : 0,
      },
      volume: {
        perDay: volumePerDay,
        total30Days: received30.length,
        total7Days: volumePerDay.slice(-7).reduce((a, j) => a + j.total, 0),
      },
      pickup: {
        averageHours: round1(average(delays30)),
        previousMonthAverageHours: round1(average(previousPickups.map(delay))),
        count30Days: delays30.length,
        within24hShare: part((h) => h <= 24),
        within48hShare: part((h) => h <= 48),
        after48hShare: part((h) => h > 48),
      },
      incidents: {
        count30Days: incidents30.length,
        rate: received30.length ? round1((incidents30.length / received30.length) * 100) : null,
      },
      companies,
      perSite,
      toHandle: {
        returnsToValidate,
        alerts,
        failedEmails: failedNotifications,
        lastReminderRun: await this.reminders.lastRun(siteIds),
        inactiveAccounts:
          user.role === 'SUPER_ADMIN' && !siteId ? await this.inactiveAccounts() : [],
      },
    };
  }

  /** Active accounts with no login for 30 days (super admin global view). */
  private async inactiveAccounts() {
    const since = new Date(Date.now() - 30 * DAY_MS);
    const [users, logins] = await Promise.all([
      this.prisma.user.findMany({
        where: { active: true, createdAt: { lt: since } },
        select: { id: true, firstName: true, lastName: true, role: true },
      }),
      this.prisma.auditLog.findMany({
        where: { action: 'LOGIN', dateTime: { gte: since } },
        select: { userId: true },
        distinct: ['userId'],
      }),
    ]);
    const connected = new Set(logins.map((c) => c.userId));
    return users.filter((u) => !connected.has(u.id));
  }
}
