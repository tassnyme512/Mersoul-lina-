import type { TypeContrat } from '@/shared/constants/enums';
import { api } from './api';

export interface Page<T> {
  elements: T[];
  total: number;
  page: number;
  taille: number;
}

export interface Societe {
  id: string;
  siteId: string;
  raisonSociale: string;
  email: string;
  numeroBureau: string | null;
  typeContrat: TypeContrat;
}

export interface Membre {
  id: string;
  societeId: string;
  nom: string;
  prenom: string;
  email: string;
}

export interface Emplacement {
  id: string;
  siteId: string;
  code: string;
  libelle: string;
  capacite: number;
  /** Nombre de courriers actuellement rangés à cet emplacement. */
  occupation: number;
}

export interface Transporteur {
  id: string;
  nom: string;
  urlSuivi: string | null;
}

/** Autocomplétion des sociétés d'un site (REC-05). */
export function rechercherSocietes(siteId: string, recherche: string) {
  const parametres = new URLSearchParams({ siteId, recherche, taille: '8' });
  return api<Page<Societe>>(`/societes?${parametres}`);
}

export function membresDeLaSociete(societeId: string) {
  return api<Page<Membre>>(`/membres?societeId=${societeId}&taille=100`);
}

export function emplacementsDuSite(siteId: string) {
  return api<Emplacement[]>(`/emplacements?siteId=${siteId}`);
}

export function listerTransporteurs() {
  return api<Transporteur[]>('/transporteurs');
}
