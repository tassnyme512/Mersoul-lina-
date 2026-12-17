import type { Role } from '@/shared/constants/enums';
import { api } from './api';

export interface SiteSummary {
  id: string;
  code: string;
  name: string;
}

/** Profile of the signed-in user, as returned by the backend (never a password). */
export interface Profile {
  id: string;
  lastName: string;
  firstName: string;
  email: string;
  role: Role;
  active: boolean;
  sites: SiteSummary[];
}

export interface LoginResponse {
  accessToken: string;
  user: Profile;
}

/** POST /api/auth/connexion */
export function logIn(email: string, password: string) {
  return api<LoginResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

/** GET /api/auth/moi */
export function loadProfile() {
  return api<Profile>('/auth/me');
}

/** POST /api/auth/forgot-password: sends the link by email (same response if the email is unknown). */
export function requestReset(email: string) {
  return api<{ message: string }>('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

/** POST /api/auth/reset-password: new password, with the token from the received link. */
export function resetPassword(token: string, password: string) {
  return api<{ message: string; email: string }>('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ token, password }),
  });
}
