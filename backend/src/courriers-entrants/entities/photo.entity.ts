import type { Photo } from '../../generated/prisma/client.js';

/**
 * Photo de l'envoi prise à la réception (REC-06).
 *
 * Reflet de la table `Photo` (backend/prisma/schema.prisma).
 * Si un champ est ajouté au schéma, TypeScript signale qu'il manque ici.
 */
export class PhotoEntity implements Photo {
  id: string;
  courrierId: string;
  /** Chemin du fichier dans le stockage S3. */
  url: string;
  dateCapture: Date;

  constructor(donnees: Photo) {
    Object.assign(this, donnees);
  }
}
