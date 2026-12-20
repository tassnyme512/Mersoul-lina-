import type { OutgoingStatus } from '@/shared/constants/enums';
import { api, apiFile } from './api';
import type { Page } from './referenceDataService';

export interface OutgoingMail {
  id: string;
  internalNumber: string;
  siteId: string;
  recipient: string;
  address: string;
  trackingNumber: string | null;
  /** Phone number of the driver who collected the item. */
  driverPhone: string | null;
  status: OutgoingStatus;
  sentAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
  hasScan: boolean;
  hasDepositProof: boolean;
  company: { id: string; companyName: string };
  /** null: delivered by hand. */
  carrier: { id: string; name: string; trackingUrl: string | null } | null;
  registeredBy: { id: string; firstName: string; lastName: string };
}

export type OutgoingPage = Page<OutgoingMail> & { counters: Record<OutgoingStatus, number> };

export interface NewOutgoing {
  siteId: string;
  companyId: string;
  recipient: string;
  address: string;
  carrierId?: string;
  trackingNumber?: string;
  driverPhone?: string;
}

export type FileKind = 'scan' | 'proof';

/** GET /api/outgoing-mails: newest first, with the counters per status. */
export function listOutgoing(filters: {
  siteId?: string;
  status?: OutgoingStatus;
  search?: string;
  page?: number;
}) {
  const settings = new URLSearchParams({ size: '10' });
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== '') settings.set(key, String(value));
  }
  return api<OutgoingPage>(`/outgoing-mails?${settings}`);
}

/** POST /api/outgoing-mails: status PREPARED. */
export function createOutgoing(data: NewOutgoing) {
  return api<OutgoingMail>('/outgoing-mails', { method: 'POST', body: JSON.stringify(data) });
}

/** POST /api/outgoing-mails/:id/files: scan of the document and / or proof of deposit. */
export function uploadOutgoingFiles(id: string, files: Partial<Record<FileKind, File>>) {
  const form = new FormData();
  if (files.scan) form.append('scan', files.scan);
  if (files.proof) form.append('proof', files.proof);
  return api<OutgoingMail>(`/outgoing-mails/${id}/files`, { method: 'POST', body: form });
}

/** The file itself, to open with URL.createObjectURL(). */
export function loadOutgoingFile(id: string, kind: FileKind) {
  return apiFile(`/outgoing-mails/${id}/files/${kind}`);
}

/** PREPARED → SENT */
export function markSent(id: string, trackingNumber?: string) {
  return api<OutgoingMail>(`/outgoing-mails/${id}/send`, {
    method: 'POST',
    body: JSON.stringify(trackingNumber ? { trackingNumber } : {}),
  });
}

/** SENT → DELIVERED */
export function markDelivered(id: string) {
  return api<OutgoingMail>(`/outgoing-mails/${id}/deliver`, { method: 'POST' });
}
