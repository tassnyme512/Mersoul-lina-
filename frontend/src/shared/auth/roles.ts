import type { Role } from '@/shared/constants/enums';

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: 'Super administrateur',
  MANAGER: 'Manager de site',
  RECEPTIONIST: 'Réceptionniste',
};

/** First page of each role after login (mockup: Global view / Dashboard / Home). */
export const HOME_PAGE: Record<Role, string> = {
  SUPER_ADMIN: '/global-view',
  MANAGER: '/dashboard',
  RECEPTIONIST: '/home',
};
