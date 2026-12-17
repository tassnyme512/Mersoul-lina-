import type { Role } from '@/shared/constants/enums';

export interface MenuEntry {
  label: string;
  path: string;
}

/**
 * Navigation bar entries per role ("Global view",
 * "Site manager · Main" and "Receptionist · Home" mockups).
 */
export const MENUS: Record<Role, MenuEntry[]> = {
  SUPER_ADMIN: [
    { label: 'Vue globale', path: '/global-view' },
    { label: 'Courriers', path: '/mails' },
    { label: 'Relances', path: '/reminders' },
    { label: 'Sociétés', path: '/companies' },
    { label: 'Administration', path: '/administration' },
  ],
  MANAGER: [
    { label: 'Tableau de bord', path: '/dashboard' },
    { label: 'Courriers', path: '/mails' },
    { label: 'Relances', path: '/reminders' },
    { label: 'Incidents', path: '/incidents' },
    { label: "Journal d'audit", path: '/audit-log' },
  ],
  RECEPTIONIST: [
    { label: 'Accueil', path: '/home' },
    { label: 'Courriers', path: '/mails' },
    { label: 'Réception', path: '/reception' },
    { label: 'Retraits', path: '/pickups' },
    { label: 'Sortants', path: '/outgoing' },
    { label: 'Incidents', path: '/incidents' },
  ],
};

/** Pages available to every role, on top of their menu. */
const COMMON_PAGES = ['/profile', '/notifications', '/pickups/proof'];

/** Can a role open this page? If not, it is sent back to its home page. */
export function isPageAllowed(role: Role, path: string): boolean {
  return (
    COMMON_PAGES.some((page) => path.startsWith(page)) ||
    MENUS[role].some((entry) => path === entry.path || path.startsWith(`${entry.path}/`))
  );
}
