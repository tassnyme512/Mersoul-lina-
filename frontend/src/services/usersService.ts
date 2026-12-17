import type { Role } from '@/shared/constants/enums';
import { api } from './api';
import type { SiteSummary } from './authService';
import type { Page } from './referenceDataService';

/** Staff account (never a password). */
export interface UserRow {
  id: string;
  lastName: string;
  firstName: string;
  email: string;
  role: Role;
  active: boolean;
  sites: SiteSummary[];
  lastLoginAt: string | null;
}

export interface UserData {
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  siteIds: string[];
}

/** GET /api/users: every account (super admin only). */
export function listUsers() {
  return api<Page<UserRow>>('/users?size=100');
}

/** POST /api/users without a password: the person receives an invitation email. */
export function inviteUser(data: UserData) {
  return api<UserRow & { invitationSent: boolean }>('/users', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

/** PATCH /api/users/:id: role, sites, active account… */
export function updateUser(id: string, data: Partial<UserData> & { active?: boolean }) {
  return api<UserRow>(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
}

/** POST /api/users/:id/invitation: sends the invitation email again. */
export function resendInvitation(id: string) {
  return api<UserRow>(`/users/${id}/invitation`, { method: 'POST' });
}
