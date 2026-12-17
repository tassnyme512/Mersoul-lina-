import type {
  Confidentialite,
  Priorite,
  StatutCourrier,
  TypeContrat,
  TypeCourrier,
  TypePiece,
} from '@/shared/constants/enums';
import { api, apiFichier } from './api';
import type { Page } from './referentielsService';

/** Un courrier tel que renvoyé par GET /api/courriers. */
export interface Courrier {
  id: string;
  numeroInterne: string;
  dateReception: string;
  type: TypeCourrier;
  statut: StatutCourrier;
  priorite: Priorite;
  confidentialite: Confidentialite;
  numeroTracking: string | null;
  expediteur: string | null;
  description: string | null;
  site: { id: string; code: string; nom: string };
  societe: { id: string; raisonSociale: string; typeContrat: TypeContrat };
  membre: { id: string; nom: string; prenom: string; email: string } | null;
  emplacement: { id: string; code: string; libelle: string };
  transporteur: { id: string; nom: string } | null;
  enregistrePar: { id: string; nom: string; prenom: string };
  photos: { id: string; dateCapture: string }[];
  /** « Garder N jours de plus » : retour reproposé à partir de cette date (tâche 9). */
  retourReporteAu: string | null;
  /** Renseigné une fois le courrier remis (tâche 8). */
  retrait: {
    id: string;
    dateHeure: string;
    nomRetirant: string;
    estMandataire: boolean;
    typePiece: TypePiece;
    pieceDerniersCaracteres: string;
    agent: { prenom: string; nom: string };
  } | null;
}

export interface Compteurs {
  parStatut: Record<StatutCourrier, number>;
  enAttente: number;
  total: number;
}

export interface NouveauCourrier {
  siteId: string;
  type: TypeCourrier;
  priorite: Priorite;
  confidentialite: Confidentialite;
  transporteurId?: string;
  numeroTracking?: string;
  expediteur?: string;
  description?: string;
  societeId: string;
  membreId?: string;
  emplacementId: string;
}

export interface FiltresCourriers {
  siteId?: string;
  statut?: StatutCourrier;
  recherche?: string;
  page?: number;
}

function enParametres(filtres: object) {
  const parametres = new URLSearchParams();
  for (const [cle, valeur] of Object.entries(filtres)) {
    if (valeur !== undefined && valeur !== '') parametres.set(cle, String(valeur));
  }
  return parametres.toString();
}

export function listerCourriers(filtres: FiltresCourriers) {
  return api<Page<Courrier>>(`/courriers?${enParametres({ ...filtres, taille: 10 })}`);
}

export function compterCourriers(siteId?: string) {
  return api<Compteurs>(`/courriers/compteurs?${enParametres({ siteId })}`);
}

export function trouverCourrier(id: string) {
  return api<Courrier>(`/courriers/${id}`);
}

/** Étape 1 : enregistrement (statut RECU, numéro interne attribué par le serveur). */
export function enregistrerCourrier(donnees: NouveauCourrier) {
  return api<Courrier>('/courriers', { method: 'POST', body: JSON.stringify(donnees) });
}

/** Étape 2 : envoi des photos (avant la validation). */
export function envoyerPhotos(courrierId: string, photos: File[]) {
  const formulaire = new FormData();
  photos.forEach((photo) => formulaire.append('photos', photo));
  return api<Courrier>(`/courriers/${courrierId}/photos`, { method: 'POST', body: formulaire });
}

/** Étape 3 : validation (statut NOTIFIE, QR code créé, email d'arrivée en file d'envoi). */
export function validerCourrier(courrierId: string) {
  return api<Courrier>(`/courriers/${courrierId}/valider`, { method: 'POST' });
}

/** Une photo, à afficher avec URL.createObjectURL(). */
export function chargerPhoto(courrierId: string, photoId: string) {
  return apiFichier(`/courriers/${courrierId}/photos/${photoId}`);
}

/** PATCH /api/courriers/:id/date-reception : correction par un manager (jamais dans le futur, tracée). */
export function corrigerDateReception(courrierId: string, dateReception: string) {
  return api<Courrier>(`/courriers/${courrierId}/date-reception`, {
    method: 'PATCH',
    body: JSON.stringify({ dateReception }),
  });
}
