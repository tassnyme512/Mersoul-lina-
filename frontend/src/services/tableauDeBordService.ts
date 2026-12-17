import { api } from './api';

export interface SiteResume {
  id: string;
  code: string;
  nom: string;
}

export interface LigneSite extends SiteResume {
  agents: number;
  enAttente: number;
  plusDe7Jours: number;
  volume30Jours: number;
  tempsMoyenRetraitHeures: number | null;
  tauxIncident: number | null;
  etat: 'NORMAL' | 'A_SURVEILLER';
  delaisParDefaut: boolean;
}

/** Réponse de GET /api/tableau-de-bord (DASH-01 à DASH-05). */
export interface Indicateurs {
  sites: SiteResume[];
  genereLe: string;
  enAttente: {
    total: number;
    plusDe7Jours: number;
    parStatut: { RECU: number; NOTIFIE: number; RELANCE: number; A_RETOURNER: number };
    courbe: { jour: string; enAttente: number }[];
    depuisHier: number;
  };
  volume: {
    /** 30 jours, du plus ancien à aujourd'hui ; parSite est indexé par code de site (TUN, CHA). */
    parJour: { jour: string; total: number; parSite: Record<string, number> }[];
    total30Jours: number;
    total7Jours: number;
  };
  retrait: {
    tempsMoyenHeures: number | null;
    tempsMoyenMoisPrecedentHeures: number | null;
    nombre30Jours: number;
    partSous24h: number | null;
    partSous48h: number | null;
    partApres48h: number | null;
  };
  incidents: { nombre30Jours: number; taux: number | null };
  societes: { id: string; raisonSociale: string; volume: number }[];
  parSite: LigneSite[];
  aTraiter: {
    retoursAValider: number;
    alertes: number;
    emailsEnEchec: number;
    derniereTacheRelances: {
      date: string;
      manuelle: boolean;
      relances: number;
      alertes: number;
      retours: number;
    } | null;
    comptesInactifs: { id: string; prenom: string; nom: string; role: string }[];
  };
}

/** Sans siteId : tous les sites de l'utilisateur (vue globale du super admin). */
export function chargerIndicateurs(siteId?: string) {
  return api<Indicateurs>(`/tableau-de-bord${siteId ? `?siteId=${siteId}` : ''}`);
}
