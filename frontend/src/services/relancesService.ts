import type {
  StatutCourrier,
  StatutEnvoi,
  TypeCourrier,
  TypeNotification,
} from '@/shared/constants/enums';
import { api } from './api';
import type { Notification } from './notificationsService';

export type EtapeRelance = 'RELANCE_1' | 'RELANCE_2' | 'ALERTE' | 'A_RETOURNER' | null;

export interface Delais {
  delaiRelance1: number;
  delaiRelance2: number;
  delaiAlerteManager: number;
  delaiRetour: number;
}

export interface SyntheseRelances {
  etapes: { relance1: number; relance2: number; alerte: number; aRetourner: number };
  derniereExecution: {
    date: string;
    manuelle: boolean;
    relances: number;
    alertes: number;
    retours: number;
  } | null;
  prochaineExecution: string;
  heureExecution: number;
  /** Les délais du site choisi (null quand plusieurs sites sont affichés). */
  delais: Delais | null;
}

interface CourrierSuivi {
  id: string;
  numeroInterne: string;
  siteId: string;
  type: TypeCourrier;
  statut: StatutCourrier;
  dateReception: string;
  retourReporteAu: string | null;
  societe: { id: string; raisonSociale: string };
  membre: { id: string; prenom: string; nom: string } | null;
  emplacement: { code: string };
  notifications: { type: TypeNotification; dateEnvoi: string; statutEnvoi: StatutEnvoi }[];
  jours: number;
}

export interface RelanceEnCours extends CourrierSuivi {
  etape: EtapeRelance;
  derniereAction: { type: TypeNotification; date: string } | null;
  /** Date au format AAAA-MM-JJ. */
  prochaineEtape: { libelle: string; date: string };
}

export interface RetourAValider extends CourrierSuivi {
  relances: number;
  alerte: boolean;
}

function avecSite(chemin: string, siteId?: string) {
  return siteId ? `${chemin}?siteId=${siteId}` : chemin;
}

/** GET /api/relances/synthese */
export function chargerSynthese(siteId?: string) {
  return api<SyntheseRelances>(avecSite('/relances/synthese', siteId));
}

/** GET /api/relances/en-cours */
export function relancesEnCours(siteId?: string) {
  return api<RelanceEnCours[]>(avecSite('/relances/en-cours', siteId));
}

/** GET /api/relances/retours */
export function retoursAValider(siteId?: string) {
  return api<RetourAValider[]>(avecSite('/relances/retours', siteId));
}

/** POST /api/relances/executer : la tâche du matin, tout de suite. */
export function executerRelances(siteId?: string) {
  return api<
    {
      siteId: string;
      code: string;
      relances1: number;
      relances2: number;
      alertes: number;
      retours: number;
    }[]
  >(avecSite('/relances/executer', siteId), { method: 'POST' });
}

/** POST /api/relances/courriers/:id/relancer */
export function relancerCourrier(courrierId: string) {
  return api<Notification>(`/relances/courriers/${courrierId}/relancer`, { method: 'POST' });
}

/** POST /api/relances/courriers/:id/valider-retour */
export function validerRetour(courrierId: string) {
  return api<{ id: string; statut: StatutCourrier }>(
    `/relances/courriers/${courrierId}/valider-retour`,
    {
      method: 'POST',
    },
  );
}

/** POST /api/relances/courriers/:id/reporter */
export function reporterRetour(courrierId: string, jours = 5) {
  return api<{ id: string; retourReporteAu: string }>(
    `/relances/courriers/${courrierId}/reporter`,
    {
      method: 'POST',
      body: JSON.stringify({ jours }),
    },
  );
}
