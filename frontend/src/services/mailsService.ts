import type {
  Confidentiality,
  Priority,
  MailStatus,
  ContractType,
  MailType,
  IdDocumentType,
} from '@/shared/constants/enums';
import { api, apiFile } from './api';
import type { Page } from './referenceDataService';

/** A mail as returned by GET /api/mails. */
export interface Mail {
  id: string;
  internalNumber: string;
  receivedAt: string;
  type: MailType;
  status: MailStatus;
  priority: Priority;
  confidentiality: Confidentiality;
  trackingNumber: string | null;
  /** Phone number of the delivery driver. */
  driverPhone: string | null;
  sender: string | null;
  description: string | null;
  site: { id: string; code: string; name: string };
  company: { id: string; companyName: string; contractType: ContractType };
  member: { id: string; lastName: string; firstName: string; email: string } | null;
  location: { id: string; code: string; label: string };
  carrier: { id: string; name: string } | null;
  registeredBy: { id: string; lastName: string; firstName: string };
  photos: { id: string; capturedAt: string }[];
  /** "Keep N more days": return proposed again from this date (task 9). */
  returnPostponedUntil: string | null;
  /** Filled in once the mail has been handed over (task 8). */
  pickup: {
    id: string;
    dateTime: string;
    collectorName: string;
    isProxy: boolean;
    idDocumentType: IdDocumentType;
    idDocumentLastChars: string;
    agent: { firstName: string; lastName: string };
  } | null;
}

export interface Counters {
  byStatus: Record<MailStatus, number>;
  pending: number;
  total: number;
}

export interface NewMail {
  siteId: string;
  type: MailType;
  priority: Priority;
  confidentiality: Confidentiality;
  carrierId?: string;
  trackingNumber?: string;
  driverPhone?: string;
  sender?: string;
  description?: string;
  companyId: string;
  memberId?: string;
  /**
   * In place of memberId: a person typed at the front desk. Unknown email: the person is created in
   * the company; known in another company: they are moved to this one (they changed jobs).
   */
  recipient?: { email: string; firstName: string; lastName: string };
  locationId: string;
}

export interface MailFilters {
  siteId?: string;
  status?: MailStatus;
  search?: string;
  page?: number;
}

function toParams(filters: object) {
  const settings = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== '') settings.set(key, String(value));
  }
  return settings.toString();
}

export function listMails(filters: MailFilters) {
  return api<Page<Mail>>(`/mails?${toParams({ ...filters, size: 10 })}`);
}

export function countMails(siteId?: string) {
  return api<Counters>(`/mails/counters?${toParams({ siteId })}`);
}

export function findMail(id: string) {
  return api<Mail>(`/mails/${id}`);
}

/** Step 1: recording (status RECEIVED, internal number assigned by the server). */
export function saveMail(data: NewMail) {
  return api<Mail>('/mails', { method: 'POST', body: JSON.stringify(data) });
}

/** Step 2: photo upload (before validation). */
export function uploadPhotos(mailId: string, photos: File[]) {
  const form = new FormData();
  photos.forEach((photo) => form.append('photos', photo));
  return api<Mail>(`/mails/${mailId}/photos`, { method: 'POST', body: form });
}

/** Step 3: validation (status NOTIFIED, QR code created, arrival email queued). */
export function validateMail(mailId: string) {
  return api<Mail>(`/mails/${mailId}/validate`, { method: 'POST' });
}

/** A photo, to display with URL.createObjectURL(). */
export function loadPhoto(mailId: string, photoId: string) {
  return apiFile(`/mails/${mailId}/photos/${photoId}`);
}

/** PATCH /api/mails/:id/received-at: correction by a manager (never in the future, logged). */
export function fixReceivedAt(mailId: string, receivedAt: string) {
  return api<Mail>(`/mails/${mailId}/received-at`, {
    method: 'PATCH',
    body: JSON.stringify({ receivedAt }),
  });
}

/** The front desk's day, as returned by GET /api/mails/today. */
export interface Today {
  received: { total: number; byType: Record<MailType, number> };
  pickedUp: { total: number; averageHours: number | null };
  pending: { total: number; over7Days: number };
  outgoingToPrepare: number;
  openIncidents: number;
}

/** GET /api/mails/today: arrivals, handovers, waiting mail (home screen). */
export function todaySummary(siteId?: string) {
  return api<Today>(`/mails/today?${toParams({ siteId })}`);
}

/** The latest arrivals of a site (home screen). */
export function latestMails(siteId: string | undefined, size = 5) {
  return api<Page<Mail>>(`/mails?${toParams({ siteId, size })}`);
}
