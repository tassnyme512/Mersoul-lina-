import type { MailStatus, SendStatus, MailType, NotificationType } from '@/shared/constants/enums';
import { api } from './api';
import type { Notification } from './notificationsService';

export type ReminderStep = 'REMINDER_1' | 'REMINDER_2' | 'ALERT' | 'TO_RETURN' | null;

export interface Delays {
  reminder1Delay: number;
  reminder2Delay: number;
  managerAlertDelay: number;
  returnDelay: number;
}

export interface RemindersSummary {
  steps: { reminder1: number; reminder2: number; alert: number; toReturn: number };
  lastRun: {
    date: string;
    manual: boolean;
    reminders: number;
    alerts: number;
    returns: number;
  } | null;
  nextRun: string;
  runHour: number;
  /** The delays of the selected site (null when several sites are shown). */
  delays: Delays | null;
}

interface TrackedMail {
  id: string;
  internalNumber: string;
  siteId: string;
  type: MailType;
  status: MailStatus;
  receivedAt: string;
  returnPostponedUntil: string | null;
  company: { id: string; companyName: string };
  member: { id: string; firstName: string; lastName: string } | null;
  location: { code: string };
  notifications: { type: NotificationType; sentAt: string; sendStatus: SendStatus }[];
  days: number;
}

export interface ActiveReminder extends TrackedMail {
  step: ReminderStep;
  lastAction: { type: NotificationType; date: string } | null;
  /** Date in YYYY-MM-DD format. */
  nextStep: { label: string; date: string };
}

export interface ReturnToValidate extends TrackedMail {
  reminders: number;
  alert: boolean;
}

function withSite(path: string, siteId?: string) {
  return siteId ? `${path}?siteId=${siteId}` : path;
}

/** GET /api/relances/synthese */
export function loadSummary(siteId?: string) {
  return api<RemindersSummary>(withSite('/reminders/summary', siteId));
}

/** GET /api/relances/en-cours */
export function activeReminders(siteId?: string) {
  return api<ActiveReminder[]>(withSite('/reminders/in-progress', siteId));
}

/** GET /api/relances/retours */
export function returnsToValidate(siteId?: string) {
  return api<ReturnToValidate[]>(withSite('/reminders/returns', siteId));
}

/** POST /api/reminders/run: the morning job, right now. */
export function runReminders(siteId?: string) {
  return api<
    {
      siteId: string;
      code: string;
      reminders1: number;
      reminders2: number;
      alerts: number;
      returns: number;
    }[]
  >(withSite('/reminders/run', siteId), { method: 'POST' });
}

/** POST /api/relances/courriers/:id/relancer */
export function remindMail(mailId: string) {
  return api<Notification>(`/reminders/mails/${mailId}/remind`, { method: 'POST' });
}

/** POST /api/relances/courriers/:id/valider-retour */
export function confirmReturn(mailId: string) {
  return api<{ id: string; status: MailStatus }>(`/reminders/mails/${mailId}/confirm-return`, {
    method: 'POST',
  });
}

/** POST /api/relances/courriers/:id/reporter */
export function postponeReturn(mailId: string, days = 5) {
  return api<{ id: string; returnPostponedUntil: string }>(`/reminders/mails/${mailId}/postpone`, {
    method: 'POST',
    body: JSON.stringify({ days }),
  });
}
