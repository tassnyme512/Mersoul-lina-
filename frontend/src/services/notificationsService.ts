import type { SendStatus, MailType, NotificationType } from '@/shared/constants/enums';
import { api } from './api';
import type { Page } from './referenceDataService';

/** A row of the notification history (NOT-03). */
export interface Notification {
  id: string;
  mailId: string | null;
  recipientEmail: string;
  channel: 'EMAIL' | 'IN_APP' | 'SMS' | 'WHATSAPP';
  type: NotificationType;
  sendStatus: SendStatus;
  attempts: number;
  error: string | null;
  sentAt: string;
  mail: {
    id: string;
    internalNumber: string;
    siteId: string;
    type: MailType;
    company: { companyName: string };
    member: { firstName: string; lastName: string } | null;
  } | null;
}

export interface NotificationFilters {
  siteId?: string;
  mailId?: string;
  status?: SendStatus;
  page?: number;
}

function request(settings: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(settings)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

/** GET /api/notifications: history, newest first. */
export function listNotifications(filters: NotificationFilters = {}) {
  return api<Page<Notification>>(`/notifications${request({ ...filters, size: 15 })}`);
}

/** GET /api/notifications/counters: failed and pending sends (bell badge). */
export function countNotifications(siteId?: string) {
  return api<{ failures: number; pending: number }>(
    `/notifications/counters${request({ siteId })}`,
  );
}

/** POST /api/notifications/:id/renvoyer */
export function resendNotification(id: string) {
  return api<Notification>(`/notifications/${id}/resend`, { method: 'POST' });
}
