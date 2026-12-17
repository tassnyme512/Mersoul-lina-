import type { ContractType } from '@/shared/constants/enums';
import { api } from './api';
import type { Page } from './referenceDataService';

/** Company as shown on the "Companies and members" screen. */
export interface CompanyRow {
  id: string;
  siteId: string;
  companyName: string;
  taxId: string;
  email: string;
  phone: string | null;
  officeNumber: string | null;
  contractType: ContractType;
  active: boolean;
  memberCount: number;
  /** Mail still waiting at the front desk. */
  pendingCount: number;
}

export interface MemberRow {
  id: string;
  companyId: string;
  lastName: string;
  firstName: string;
  email: string;
  phone: string | null;
  pendingCount: number;
}

export interface NewMember {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
}

export interface CompanyData {
  siteId: string;
  companyName: string;
  taxId: string;
  email: string;
  phone?: string;
  officeNumber?: string;
  contractType: ContractType;
}

/** GET /api/companies: one page of companies, with their counters. */
export function listCompanies(filters: {
  siteId?: string;
  search?: string;
  contractType?: ContractType;
  page?: number;
}) {
  const query = new URLSearchParams({ size: '20', page: String(filters.page ?? 1) });
  if (filters.siteId) query.set('siteId', filters.siteId);
  if (filters.search) query.set('search', filters.search);
  if (filters.contractType) query.set('contractType', filters.contractType);
  return api<Page<CompanyRow>>(`/companies?${query}`);
}

/** POST /api/companies: the company and its first members, in one go. */
export function createCompany(data: CompanyData & { members: NewMember[] }) {
  return api<CompanyRow>('/companies', { method: 'POST', body: JSON.stringify(data) });
}

/** PATCH /api/companies/:id */
export function updateCompany(id: string, data: Partial<CompanyData>) {
  return api<CompanyRow>(`/companies/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
}

/** DELETE /api/companies/:id: deactivation (the mail history is kept). */
export function deactivateCompany(id: string) {
  return api<CompanyRow>(`/companies/${id}`, { method: 'DELETE' });
}

/** GET /api/members?companyId=…: the members of a company, with their mail waiting. */
export function listMembers(companyId: string) {
  return api<Page<MemberRow>>(`/members?companyId=${companyId}&size=100`);
}

/** POST /api/members */
export function createMember(companyId: string, data: NewMember) {
  return api<MemberRow>('/members', {
    method: 'POST',
    body: JSON.stringify({ companyId, ...data }),
  });
}

/** PATCH /api/members/:id */
export function updateMember(id: string, data: Partial<NewMember>) {
  return api<MemberRow>(`/members/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
}

/** DELETE /api/members/:id: deactivation. */
export function deactivateMember(id: string) {
  return api<MemberRow>(`/members/${id}`, { method: 'DELETE' });
}
