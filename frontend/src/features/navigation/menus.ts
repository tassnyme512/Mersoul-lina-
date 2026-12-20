import type { Role } from '@/shared/constants/enums';

/** One color of the logo per module, shown as a small square in the menu. */
export type ModuleColor = 'blue' | 'yellow' | 'green' | 'pink';

export interface MenuEntry {
  label: string;
  path: string;
  color?: ModuleColor;
}

/**
 * Navigation bar entries per role ("Global view",
 * "Site manager · Main" and "Receptionist · Home" mockups).
 */
export const MENUS: Record<Role, MenuEntry[]> = {
  SUPER_ADMIN: [
    { label: 'Vue globale', path: '/global-view' },
    { label: 'Courriers', path: '/mails', color: 'blue' },
    { label: 'Relances', path: '/reminders', color: 'yellow' },
    { label: 'Sociétés', path: '/companies', color: 'green' },
    { label: 'Administration', path: '/administration', color: 'pink' },
  ],
  MANAGER: [
    { label: 'Tableau de bord', path: '/dashboard' },
    { label: 'Courriers', path: '/mails', color: 'blue' },
    { label: 'Relances', path: '/reminders', color: 'yellow' },
    { label: 'Incidents', path: '/incidents', color: 'pink' },
    { label: "Journal d'audit", path: '/audit-log', color: 'pink' },
  ],
  RECEPTIONIST: [
    { label: 'Accueil', path: '/home' },
    { label: 'Courriers', path: '/mails', color: 'blue' },
    { label: 'Réception', path: '/reception', color: 'blue' },
    { label: 'Retraits', path: '/pickups', color: 'yellow' },
    { label: 'Sortants', path: '/outgoing', color: 'green' },
    { label: 'Incidents', path: '/incidents', color: 'pink' },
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
