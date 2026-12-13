import type { Role } from '@/shared/constants/enums';

export interface EntreeMenu {
  libelle: string;
  chemin: string;
}

/**
 * Entrées de la barre de navigation selon le rôle (maquettes « Vue globale »,
 * « Manager de site · Main » et « Réceptionniste · Accueil »).
 */
export const MENUS: Record<Role, EntreeMenu[]> = {
  SUPER_ADMIN: [
    { libelle: 'Vue globale', chemin: '/vue-globale' },
    { libelle: 'Courriers', chemin: '/courriers' },
    { libelle: 'Relances', chemin: '/relances' },
    { libelle: 'Sociétés', chemin: '/societes' },
    { libelle: 'Administration', chemin: '/administration' },
  ],
  MANAGER: [
    { libelle: 'Tableau de bord', chemin: '/tableau-de-bord' },
    { libelle: 'Courriers', chemin: '/courriers' },
    { libelle: 'Relances', chemin: '/relances' },
    { libelle: 'Incidents', chemin: '/incidents' },
    { libelle: "Journal d'audit", chemin: '/journal-audit' },
  ],
  RECEPTIONNISTE: [
    { libelle: 'Accueil', chemin: '/accueil' },
    { libelle: 'Courriers', chemin: '/courriers' },
    { libelle: 'Réception', chemin: '/reception' },
    { libelle: 'Retraits', chemin: '/retraits' },
    { libelle: 'Sortants', chemin: '/sortants' },
    { libelle: 'Incidents', chemin: '/incidents' },
  ],
};

/** Pages accessibles à tous les rôles, en plus de leur menu. */
const PAGES_COMMUNES = ['/profil', '/notifications', '/retraits/preuve'];

/** Un rôle peut-il ouvrir cette page ? Sinon, il est renvoyé vers sa page d'accueil. */
export function pageAutorisee(role: Role, chemin: string): boolean {
  return (
    PAGES_COMMUNES.some((page) => chemin.startsWith(page)) ||
    MENUS[role].some((entree) => chemin === entree.chemin || chemin.startsWith(`${entree.chemin}/`))
  );
}
