import type { StatutEnvoi, TypeCourrier, TypeNotification } from '@/shared/constants/enums';
import { api } from './api';
import type { Page } from './referentielsService';

/** Une ligne de l'historique des notifications (NOT-03). */
export interface Notification {
  id: string;
  courrierId: string | null;
  destinataireEmail: string;
  canal: 'EMAIL' | 'IN_APP' | 'SMS' | 'WHATSAPP';
  type: TypeNotification;
  statutEnvoi: StatutEnvoi;
  tentatives: number;
  erreur: string | null;
  dateEnvoi: string;
  courrier: {
    id: string;
    numeroInterne: string;
    siteId: string;
    type: TypeCourrier;
    societe: { raisonSociale: string };
    membre: { prenom: string; nom: string } | null;
  } | null;
}

export interface FiltresNotifications {
  siteId?: string;
  courrierId?: string;
  statut?: StatutEnvoi;
  page?: number;
}

function requete(parametres: Record<string, string | number | undefined>) {
  const recherche = new URLSearchParams();
  for (const [cle, valeur] of Object.entries(parametres)) {
    if (valeur !== undefined && valeur !== '') recherche.set(cle, String(valeur));
  }
  const texte = recherche.toString();
  return texte ? `?${texte}` : '';
}

/** GET /api/notifications : historique, le plus récent en premier. */
export function listerNotifications(filtres: FiltresNotifications = {}) {
  return api<Page<Notification>>(`/notifications${requete({ ...filtres, taille: 15 })}`);
}

/** GET /api/notifications/compteurs : envois en échec et en attente (pastille de la cloche). */
export function compterNotifications(siteId?: string) {
  return api<{ echecs: number; enAttente: number }>(
    `/notifications/compteurs${requete({ siteId })}`,
  );
}

/** POST /api/notifications/:id/renvoyer */
export function renvoyerNotification(id: string) {
  return api<Notification>(`/notifications/${id}/renvoyer`, { method: 'POST' });
}
