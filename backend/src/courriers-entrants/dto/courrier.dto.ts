import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDate,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import {
  Confidentialite,
  Priorite,
  StatutCourrier,
  TypeCourrier,
} from '../../generated/prisma/enums.js';
import { PaginationDto } from '../../common/pagination/pagination.js';
import { VersBooleen } from '../../common/dto/filtre-actif.js';

/** Enregistrement d'un courrier à l'accueil (REC-03 à REC-08). Le numéro et la date sont fixés par le serveur. */
export class CreerCourrierDto {
  @IsUUID()
  siteId: string;

  @IsEnum(TypeCourrier)
  type: TypeCourrier;

  /** Facultatif : une lettre déposée à la main n'a pas de transporteur. */
  @IsOptional()
  @IsUUID()
  transporteurId?: string;

  /** Obligatoire pour un recommandé (RG-4). */
  @IsOptional()
  @IsString()
  @MaxLength(60)
  numeroTracking?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  expediteur?: string;

  /** Interdite pour un document confidentiel. */
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsEnum(Priorite)
  priorite?: Priorite;

  @IsOptional()
  @IsEnum(Confidentialite)
  confidentialite?: Confidentialite;

  @IsUUID()
  societeId: string;

  /** Vide = courrier adressé à toute la société. */
  @IsOptional()
  @IsUUID()
  membreId?: string;

  @IsUUID()
  emplacementId: string;
}

/** Correction de la date de réception par un manager (REC-02). */
export class CorrigerDateDto {
  @Type(() => Date)
  @IsDate({ message: 'La date de réception doit être une date valide.' })
  dateReception: Date;
}

/** Filtres de la liste : GET /api/courriers?siteId=…&statut=NOTIFIE&recherche=TUN-2026 */
export class ListerCourriersDto extends PaginationDto {
  @IsOptional()
  @IsUUID()
  siteId?: string;

  @IsOptional()
  @IsEnum(StatutCourrier)
  statut?: StatutCourrier;

  @IsOptional()
  @IsEnum(TypeCourrier)
  type?: TypeCourrier;

  @IsOptional()
  @IsUUID()
  emplacementId?: string;

  @IsOptional()
  @IsUUID()
  societeId?: string;

  /** Recherche dans le numéro interne, le numéro de suivi, la société et le destinataire. */
  @IsOptional()
  @IsString()
  recherche?: string;

  /** ?urgents=true : seulement les courriers urgents. */
  @IsOptional()
  @VersBooleen()
  @IsBoolean()
  urgents?: boolean;
}

/** GET /api/courriers/compteurs?siteId=… */
export class CompteursDto {
  @IsOptional()
  @IsUUID()
  siteId?: string;
}
