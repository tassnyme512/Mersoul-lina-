import type { IncidentStatus, IncidentType, MailType } from '@/shared/constants/enums';
import { api, apiFile } from './api';
import type { Page } from './referenceDataService';

type Person = { id: string; firstName: string; lastName: string };

export interface Incident {
  id: string;
  /** Shown as INC-0007. */
  number: number;
  type: IncidentType;
  description: string;
  status: IncidentStatus;
  siteId: string;
  hasPhoto: boolean;
  declaredAt: string;
  resolvedAt: string | null;
  resolution: string | null;
  mail: {
    id: string;
    internalNumber: string;
    type: MailType;
    company: { id: string; companyName: string };
  };
  declaredBy: Person;
  resolvedBy: Person | null;
}

export interface IncidentSummary {
  incidents30: number;
  received30: number;
  /** Incidents / mails received over 30 days, in %. Null without any mail. */
  rate: number | null;
  open: number;
}

/** "INC-0007" */
export const incidentNumber = (incident: Pick<Incident, 'number'>) =>
  `INC-${String(incident.number).padStart(4, '0')}`;

function query(params: Record<string, string | number | undefined>) {
  const settings = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') settings.set(key, String(value));
  }
  return settings.toString();
}

/** GET /api/incidents: newest first. */
export function listIncidents(filters: {
  siteId?: string;
  status?: IncidentStatus;
  page?: number;
}) {
  return api<Page<Incident>>(`/incidents?${query({ ...filters, size: 10 })}`);
}

/** GET /api/incidents/summary: incident rate over 30 days. */
export function incidentSummary(siteId?: string) {
  return api<IncidentSummary>(`/incidents/summary?${query({ siteId })}`);
}

/** POST /api/incidents: the mail is given by its number (TUN-20261203-0017). */
export function declareIncident(data: {
  mailNumber: string;
  type: IncidentType;
  description: string;
}) {
  return api<Incident>('/incidents', { method: 'POST', body: JSON.stringify(data) });
}

/** POST /api/incidents/:id/photo */
export function uploadIncidentPhoto(id: string, photo: File) {
  const form = new FormData();
  form.append('photo', photo);
  return api<Incident>(`/incidents/${id}/photo`, { method: 'POST', body: form });
}

/** The photo, to display with URL.createObjectURL(). */
export function loadIncidentPhoto(id: string) {
  return apiFile(`/incidents/${id}/photo`);
}

/** POST /api/incidents/:id/resolve (manager or super admin). */
export function resolveIncident(id: string, resolution: string) {
  return api<Incident>(`/incidents/${id}/resolve`, {
    method: 'POST',
    body: JSON.stringify({ resolution }),
  });
}
