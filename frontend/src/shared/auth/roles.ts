import type { Role } from '@/shared/constants/enums';

export const LIBELLES_ROLE: Record<Role, string> = {
  SUPER_ADMIN: 'Super administrateur',
  MANAGER: 'Manager de site',
  RECEPTIONNISTE: 'Réceptionniste',
};

/** Première page de chaque rôle après la connexion (maquette : Vue globale / Tableau de bord / Accueil). */
export const PAGE_ACCUEIL: Record<Role, string> = {
  SUPER_ADMIN: '/vue-globale',
  MANAGER: '/tableau-de-bord',
  RECEPTIONNISTE: '/accueil',
};
