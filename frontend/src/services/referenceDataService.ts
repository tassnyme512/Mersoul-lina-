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

export function companyMembers(companyId: string) {
  return api<Page<Member>>(`/members?companyId=${companyId}&size=100`);
}

export function siteLocations(siteId: string) {
  return api<Location[]>(`/locations?siteId=${siteId}`);
}

export function listCarriers() {
  return api<Carrier[]>('/carriers');
}
