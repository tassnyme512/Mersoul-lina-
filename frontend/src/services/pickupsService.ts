import type {
  Confidentiality,
  Priority,
  MailStatus,
  SendStatus,
  MailType,
  IdDocumentType,
} from '@/shared/constants/enums';
import { api, apiFile } from './api';

/** A mail as the handover screen sees it. */
export interface MailToHandOver {
  id: string;
  internalNumber: string;
  siteId: string;
  type: MailType;
  confidentiality: Confidentiality;
  confidential: boolean;
  priority: Priority;
  status: MailStatus;
  receivedAt: string;
  company: { id: string; companyName: string; email: string };
  member: { id: string; firstName: string; lastName: string; email: string } | null;
  location: { code: string; label: string };
  photos: { id: string }[];
}

/** Preuve de retrait (RET-04). */
export interface Pickup {
  id: string;
  siteId: string;
  dateTime: string;
  ipAddress: string;
  idDocumentType: IdDocumentType;
  idDocumentLastChars: string;
  collectorName: string;
  isProxy: boolean;
  member: { id: string; firstName: string; lastName: string } | null;
  agent: { id: string; firstName: string; lastName: string };
  mails: (MailToHandOver & {
    notifications: { id: string; sendStatus: SendStatus; recipientEmail: string }[];
  })[];
}

export interface NewHandover {
  mailIds: string[];
  memberId?: string;
  collectorName?: string;
  idDocumentType: IdDocumentType;
  idDocumentLastChars: string;
  /** PNG image of the signature (data URL). */
  signature: string;
}

/** Internal number (TUN-20261213-0007) or QR code content? */
export const NUMBER_FORMAT = /^[A-Z]{2,10}-\d{8}-\d{4}$/i;

/** GET /api/pickups/code/:code (scanned QR code). */
export function mailByCode(code: string) {
  return api<MailToHandOver>(`/pickups/code/${encodeURIComponent(code)}`);
}

/** GET /api/pickups/number/:number (without a QR code). */
export function mailByNumber(number: string) {
  return api<MailToHandOver>(`/pickups/number/${encodeURIComponent(number.trim().toUpperCase())}`);
}

/** GET /api/pickups/to-hand-over: mail waiting for pickup. */
export function mailsToHandOver(filters: { siteId?: string; companyId?: string; search?: string }) {
  const settings = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value) settings.set(key, value);
  }
  return api<MailToHandOver[]>(`/pickups/to-hand-over?${settings.toString()}`);
}

/** POST /api/retraits */
export function recordHandover(handover: NewHandover) {
  return api<Pickup>('/pickups', { method: 'POST', body: JSON.stringify(handover) });
}

/** GET /api/retraits/:id */
export function findPickup(id: string) {
  return api<Pickup>(`/pickups/${id}`);
}

/** GET /api/pickups/:id/signature: protected image, to display with URL.createObjectURL(). */
export function loadSignature(id: string) {
  return apiFile(`/pickups/${id}/signature`);
}
