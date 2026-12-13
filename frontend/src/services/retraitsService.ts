import type {
  Confidentialite,
  Priorite,
  StatutCourrier,
  StatutEnvoi,
  TypeCourrier,
  TypePiece,
} from '@/shared/constants/enums';
import { api, apiFichier } from './api';

/** Un courrier tel que l'écran de remise le voit. */
export interface CourrierARemettre {
  id: string;
  numeroInterne: string;
  siteId: string;
  type: TypeCourrier;
  confidentialite: Confidentialite;
  confidentiel: boolean;
  priorite: Priorite;
  statut: StatutCourrier;
  dateReception: string;
  societe: { id: string; raisonSociale: string; email: string };
  membre: { id: string; prenom: string; nom: string; email: string } | null;
  emplacement: { code: string; libelle: string };
  photos: { id: string }[];
}

/** Preuve de retrait (RET-04). */
export interface Retrait {
  id: string;
  siteId: string;
  dateHeure: string;
  adresseIP: string;
  typePiece: TypePiece;
  pieceDerniersCaracteres: string;
  nomRetirant: string;
  estMandataire: boolean;
  membre: { id: string; prenom: string; nom: string } | null;
  agent: { id: string; prenom: string; nom: string };
  courriers: (CourrierARemettre & {
    notifications: { id: string; statutEnvoi: StatutEnvoi; destinataireEmail: string }[];
  })[];
}

export interface NouvelleRemise {
  courrierIds: string[];
  membreId?: string;
  nomRetirant?: string;
  typePiece: TypePiece;
  pieceDerniersCaracteres: string;
  /** Image PNG de la signature (data URL). */
  signature: string;
}

/** Numéro interne (TUN-20261213-0007) ou contenu d'un QR code ? */
export const FORMAT_NUMERO = /^[A-Z]{2,10}-\d{8}-\d{4}$/i;

/** GET /api/retraits/code/:code (QR code scanné). */
export function courrierParCode(code: string) {
  return api<CourrierARemettre>(`/retraits/code/${encodeURIComponent(code)}`);
}

/** GET /api/retraits/numero/:numero (sans QR code). */
export function courrierParNumero(numero: string) {
  return api<CourrierARemettre>(
    `/retraits/numero/${encodeURIComponent(numero.trim().toUpperCase())}`,
  );
}

/** GET /api/retraits/a-remettre : courriers qui attendent leur retrait. */
export function courriersARemettre(filtres: {
  siteId?: string;
  societeId?: string;
  recherche?: string;
}) {
  const parametres = new URLSearchParams();
  for (const [cle, valeur] of Object.entries(filtres)) {
    if (valeur) parametres.set(cle, valeur);
  }
  return api<CourrierARemettre[]>(`/retraits/a-remettre?${parametres.toString()}`);
}

/** POST /api/retraits */
export function enregistrerRemise(remise: NouvelleRemise) {
  return api<Retrait>('/retraits', { method: 'POST', body: JSON.stringify(remise) });
}

/** GET /api/retraits/:id */
export function trouverRetrait(id: string) {
  return api<Retrait>(`/retraits/${id}`);
}

/** GET /api/retraits/:id/signature : image protégée, à afficher avec URL.createObjectURL(). */
export function chargerSignature(id: string) {
  return apiFichier(`/retraits/${id}/signature`);
}
