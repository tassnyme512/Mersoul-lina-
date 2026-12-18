import type { Role } from '@/shared/constants/enums';
import type { TagTone } from '@/shared/ui';

/** Color of the role label (Team screen). */
export const ROLE_TONES: Record<Role, TagTone> = {
  SUPER_ADMIN: 'solid',
  MANAGER: 'indigo',
  RECEPTIONIST: 'neutral',
};

/**
 * "Who can do what" table: what each role is allowed to do.
 * It describes the rules applied by the backend (@Roles on each route).
 */
export const RIGHTS: { label: string; roles: Role[] }[] = [
  { label: 'Enregistrer les arrivées', roles: ['RECEPTIONIST'] },
  { label: 'Scanner et remettre un courrier', roles: ['RECEPTIONIST'] },
  { label: 'Enregistrer le courrier sortant', roles: ['SUPER_ADMIN', 'RECEPTIONIST'] },
  { label: 'Déclarer un incident', roles: ['SUPER_ADMIN', 'MANAGER', 'RECEPTIONIST'] },
  { label: 'Clôturer un incident', roles: ['SUPER_ADMIN', 'MANAGER'] },
  { label: 'Corriger une date de réception', roles: ['SUPER_ADMIN', 'MANAGER'] },
  { label: 'Tableau de bord et KPI', roles: ['SUPER_ADMIN', 'MANAGER'] },
  { label: 'Valider les retours (J+15)', roles: ['SUPER_ADMIN', 'MANAGER'] },
  { label: "Consulter le journal d'audit", roles: ['SUPER_ADMIN', 'MANAGER'] },
  { label: 'Sociétés, membres, utilisateurs', roles: ['SUPER_ADMIN'] },
  { label: 'Sites et paramètres', roles: ['SUPER_ADMIN'] },
];
