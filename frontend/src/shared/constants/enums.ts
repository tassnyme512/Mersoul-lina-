/**
 * Énumérations du cahier des charges (§5.3).
 * Copie de celles générées par Prisma dans le backend (backend/prisma/schema.prisma) :
 * si on en modifie une, il faut modifier l'autre.
 */

export const Role = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  MANAGER: 'MANAGER',
  RECEPTIONNISTE: 'RECEPTIONNISTE',
} as const;
export type Role = (typeof Role)[keyof typeof Role];

export const TypeContrat = {
  BUREAU_PRIVE: 'BUREAU_PRIVE',
  OPEN_SPACE: 'OPEN_SPACE',
  DOMICILIATION: 'DOMICILIATION',
} as const;
export type TypeContrat = (typeof TypeContrat)[keyof typeof TypeContrat];

export const TypeCourrier = {
  LETTRE: 'LETTRE',
  COLIS: 'COLIS',
  RECOMMANDE: 'RECOMMANDE',
  CADEAU: 'CADEAU',
  DOCUMENT_CONFIDENTIEL: 'DOCUMENT_CONFIDENTIEL',
} as const;
export type TypeCourrier = (typeof TypeCourrier)[keyof typeof TypeCourrier];

export const StatutCourrier = {
  RECU: 'RECU',
  NOTIFIE: 'NOTIFIE',
  RELANCE: 'RELANCE',
  RETIRE: 'RETIRE',
  A_RETOURNER: 'A_RETOURNER',
  RETOURNE: 'RETOURNE',
} as const;
export type StatutCourrier = (typeof StatutCourrier)[keyof typeof StatutCourrier];

export const Priorite = {
  NORMALE: 'NORMALE',
  URGENTE: 'URGENTE',
} as const;
export type Priorite = (typeof Priorite)[keyof typeof Priorite];

export const Confidentialite = {
  STANDARD: 'STANDARD',
  CONFIDENTIEL: 'CONFIDENTIEL',
} as const;
export type Confidentialite = (typeof Confidentialite)[keyof typeof Confidentialite];

export const Canal = {
  EMAIL: 'EMAIL',
  IN_APP: 'IN_APP',
  SMS: 'SMS',
  WHATSAPP: 'WHATSAPP',
} as const;
export type Canal = (typeof Canal)[keyof typeof Canal];

export const TypeNotification = {
  ARRIVEE: 'ARRIVEE',
  RELANCE_1: 'RELANCE_1',
  RELANCE_2: 'RELANCE_2',
  ALERTE_MANAGER: 'ALERTE_MANAGER',
  CONFIRMATION_RETRAIT: 'CONFIRMATION_RETRAIT',
} as const;
export type TypeNotification = (typeof TypeNotification)[keyof typeof TypeNotification];

export const StatutSortant = {
  PREPARE: 'PREPARE',
  ENVOYE: 'ENVOYE',
  LIVRE: 'LIVRE',
} as const;
export type StatutSortant = (typeof StatutSortant)[keyof typeof StatutSortant];

export const TypeIncident = {
  ENDOMMAGE: 'ENDOMMAGE',
  PERDU: 'PERDU',
  ERREUR_DESTINATAIRE: 'ERREUR_DESTINATAIRE',
  AUTRE: 'AUTRE',
} as const;
export type TypeIncident = (typeof TypeIncident)[keyof typeof TypeIncident];

export const StatutEnvoi = {
  EN_ATTENTE: 'EN_ATTENTE',
  ENVOYE: 'ENVOYE',
  ECHEC: 'ECHEC',
} as const;
export type StatutEnvoi = (typeof StatutEnvoi)[keyof typeof StatutEnvoi];

export const TypePiece = {
  CIN: 'CIN',
  PASSEPORT: 'PASSEPORT',
  PERMIS: 'PERMIS',
  CARTE_SEJOUR: 'CARTE_SEJOUR',
  AUTRE: 'AUTRE',
} as const;
export type TypePiece = (typeof TypePiece)[keyof typeof TypePiece];
