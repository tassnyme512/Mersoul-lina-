import { api } from './api';

export interface SiteSummary {
  id: string;
  code: string;
  name: string;
}

export interface SiteRow extends SiteSummary {
  agents: number;
  pending: number;
  over7Days: number;
  volume30Days: number;
  averagePickupHours: number | null;
  incidentRate: number | null;
  state: 'NORMAL' | 'WATCH';
  defaultDelays: boolean;
}

/** Response of GET /api/dashboard (DASH-01 to DASH-05). */
export interface Indicators {
  sites: SiteSummary[];
  generatedAt: string;
  pending: {
    total: number;
    over7Days: number;
    byStatus: { RECEIVED: number; NOTIFIED: number; REMINDED: number; TO_RETURN: number };
    curve: { day: string; pending: number }[];
    sinceYesterday: number;
  };
  volume: {
    /** 30 days, oldest first; perSite is indexed by site code (TUN, CHA). */
    perDay: { day: string; total: number; perSite: Record<string, number> }[];
    total30Days: number;
    total7Days: number;
  };
  pickup: {
    averageHours: number | null;
    previousMonthAverageHours: number | null;
    count30Days: number;
    within24hShare: number | null;
    within48hShare: number | null;
    after48hShare: number | null;
  };
  incidents: { count30Days: number; rate: number | null };
  companies: { id: string; companyName: string; volume: number }[];
  perSite: SiteRow[];
  toHandle: {
    returnsToValidate: number;
    alerts: number;
    failedEmails: number;
    lastReminderRun: {
      date: string;
      manual: boolean;
      reminders: number;
      alerts: number;
      returns: number;
    } | null;
    inactiveAccounts: { id: string; firstName: string; lastName: string; role: string }[];
  };
}

/** Without siteId: every site of the user (super admin global view). */
export function loadIndicators(siteId?: string) {
  return api<Indicators>(`/dashboard${siteId ? `?siteId=${siteId}` : ''}`);
}
