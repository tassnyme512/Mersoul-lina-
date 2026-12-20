import type { ContractType } from '@/shared/constants/enums';
import { api } from './api';

export interface Page<T> {
  elements: T[];
  total: number;
  page: number;
  size: number;
}

export interface Company {
  id: string;
  siteId: string;
  companyName: string;
  email: string;
  officeNumber: string | null;
  contractType: ContractType;
  /** The Startup Village team of the site (staff, manager). */
  isHost: boolean;
}

export interface Member {
  id: string;
  companyId: string;
  lastName: string;
  firstName: string;
  email: string;
}

export interface Location {
  id: string;
  siteId: string;
  code: string;
  label: string;
  capacity: number;
  /** Number of mails currently stored at this location. */
  occupancy: number;
}

export interface Carrier {
  id: string;
  name: string;
  trackingUrl: string | null;
}

/** Autocomplete of a site's companies (REC-05). */
export function searchCompanies(siteId: string, search: string) {
  const settings = new URLSearchParams({ siteId, search, size: '8' });
  return api<Page<Company>>(`/companies?${settings}`);
}

/** A member found by the front desk, with their company. */
export interface MemberWithCompany extends Member {
  company: { id: string; companyName: string; isHost: boolean };
}

/** Search of a person on the whole site, by name or email (reception, step 3). */
export function searchMembers(siteId: string, search: string) {
  const settings = new URLSearchParams({ siteId, search, size: '6' });
  return api<Page<MemberWithCompany>>(`/members?${settings}`);
}

export function companyMembers(companyId: string) {
  return api<Page<Member>>(`/members?companyId=${companyId}&size=100`);
}

export function siteLocations(siteId: string) {
  return api<Location[]>(`/locations?siteId=${siteId}`);
}

export function listCarriers() {
  return api<Carrier[]>('/carriers');
}

/** Carrier with its activity, for the administration screen. */
export interface CarrierRow extends Carrier {
  active: boolean;
  /** Mails received over the last 30 days. */
  recentMailCount: number;
}

/** GET /api/carriers?all=true: active and deactivated carriers. */
export function listAllCarriers() {
  return api<CarrierRow[]>('/carriers?all=true');
}

/** POST /api/carriers */
export function createCarrier(data: { name: string; trackingUrl?: string }) {
  return api<Carrier>('/carriers', { method: 'POST', body: JSON.stringify(data) });
}

/** PATCH /api/carriers/:id (e.g. { active: false }) */
export function updateCarrier(id: string, data: { name?: string; active?: boolean }) {
  return api<Carrier>(`/carriers/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
}

/** POST /api/locations */
export function createLocation(data: {
  siteId: string;
  code: string;
  label: string;
  capacity: number;
}) {
  return api<Location>('/locations', { method: 'POST', body: JSON.stringify(data) });
}

/** PATCH /api/locations/:id (capacity, label…) */
export function updateLocation(id: string, data: { label?: string; capacity?: number }) {
  return api<Location>(`/locations/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
}

/** DELETE /api/locations/:id: deactivation (the location disappears from reception). */
export function deactivateLocation(id: string) {
  return api<Location>(`/locations/${id}`, { method: 'DELETE' });
}
