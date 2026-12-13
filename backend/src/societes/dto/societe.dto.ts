import { PartialType } from '@nestjs/mapped-types';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MinLength,
} from 'class-validator';
import { TypeContrat } from '../../generated/prisma/enums.js';
import { PaginationDto } from '../../common/pagination/pagination.js';
import { VersBooleen } from '../../common/dto/filtre-actif.js';

export class CreerSocieteDto {
  @IsUUID()
  siteId: string;

  @IsString()
  @MinLength(2)
  raisonSociale: string;

  @IsString()
  @MinLength(3)
  matriculeFiscal: string;

  @IsEmail()
  email: string;

  @IsOptional()
  @IsString()
  telephone?: string;

  @IsOptional()
  @IsString()
  numeroBureau?: string;

  @IsEnum(TypeContrat)
  typeContrat: TypeContrat;
}

/** Modification : tous les champs sont facultatifs, et on peut réactiver une société (actif: true). */
export class ModifierSocieteDto extends PartialType(CreerSocieteDto) {
  @IsOptional()
  @IsBoolean()
  actif?: boolean;
}

/** Filtres de la liste : GET /api/societes?siteId=…&recherche=data&typeContrat=DOMICILIATION */
export class ListerSocietesDto extends PaginationDto {
  @IsOptional()
  @IsUUID()
  siteId?: string;

  /** Recherche dans la raison sociale (autocomplétion à la réception, REC-05). */
  @IsOptional()
  @IsString()
  recherche?: string;

  @IsOptional()
  @IsEnum(TypeContrat)
  typeContrat?: TypeContrat;

  /** Par défaut, seules les sociétés actives sont listées. ?actif=false pour voir les désactivées. */
  @IsOptional()
  @VersBooleen()
  @IsBoolean()
  actif?: boolean;
}
