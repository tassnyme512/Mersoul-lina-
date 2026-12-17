import { api } from './api';

export interface SiteRow {
  id: string;
  code: string;
  name: string;
  address: string;
  city: string;
  phone: string | null;
  pickupHours: string | null;
  companyCount: number;
  locationCount: number;
  userCount: number;
}

export interface SiteData {
  code: string;
  name: string;
  address: string;
  city: string;
  phone?: string;
  pickupHours?: string;
}

/** Reminder delays of a site, in days (REL-05). */
export interface Delays {
  reminder1Delay: number;
  reminder2Delay: number;
  managerAlertDelay: number;
  returnDelay: number;
}

/** GET /api/sites: the sites the user can see, with their counters. */
export function listSites() {
  return api<SiteRow[]>('/sites');
}

/** POST /api/sites: the default delays (3, 7, 10, 15 days) are created with it. */
export function createSite(data: SiteData) {
  return api<SiteRow>('/sites', { method: 'POST', body: JSON.stringify(data) });
}

/** PATCH /api/sites/:id */
export function updateSite(id: string, data: Partial<SiteData>) {
  return api<SiteRow>(`/sites/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
}

/** GET /api/sites/:id/settings */
export function siteDelays(id: string) {
  return api<Delays>(`/sites/${id}/settings`);
}

/** PUT /api/sites/:id/settings: the delays must be increasing. */
export function saveDelays(id: string, delays: Delays) {
  // Only the 4 delays are sent (the backend refuses unknown fields such as id).
  const { reminder1Delay, reminder2Delay, managerAlertDelay, returnDelay } = delays;
  return api<Delays>(`/sites/${id}/settings`, {
    method: 'PUT',
    body: JSON.stringify({ reminder1Delay, reminder2Delay, managerAlertDelay, returnDelay }),
  });
}
