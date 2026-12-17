import { api } from './api';
import type { Page } from './referenceDataService';

/** Filter chips of the audit log screen. */
export type AuditCategory = 'MAIL' | 'PICKUP' | 'CORRECTION' | 'SETTINGS' | 'LOGIN';

export interface AuditEntry {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  siteId: string | null;
  ipAddress: string | null;
  dateTime: string;
  valuesBefore: Record<string, unknown> | null;
  valuesAfter: Record<string, unknown> | null;
  user: { id: string; firstName: string; lastName: string } | null;
  /** Readable name of the object: mail number, company name… */
  label: string | null;
}

/** GET /api/audit: newest first. */
export function listAudit(filters: {
  siteId?: string;
  category?: AuditCategory;
  page?: number;
  size?: number;
}) {
  const query = new URLSearchParams({
    page: String(filters.page ?? 1),
    size: String(filters.size ?? 20),
  });
  if (filters.siteId) query.set('siteId', filters.siteId);
  if (filters.category) query.set('category', filters.category);
  return api<Page<AuditEntry>>(`/audit?${query}`);
}
