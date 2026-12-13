import { OmitType, PartialType } from '@nestjs/mapped-types';
import { IsBoolean, IsEmail, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';
import { PaginationDto } from '../../common/pagination/pagination.js';
import { VersBooleen } from '../../common/dto/filtre-actif.js';

export class CreerMembreDto {
  @IsUUID()
  societeId: string;

  @IsString()
  @MinLength(1)
  nom: string;

  @IsString()
  @MinLength(1)
  prenom: string;

  @IsEmail()
  email: string;

  @IsOptional()
  @IsString()
  telephone?: string;
}

/** Modification : un membre ne change pas de société (on en crée un nouveau). */
export class ModifierMembreDto extends PartialType(
  OmitType(CreerMembreDto, ['societeId'] as const),
) {
  @IsOptional()
  @IsBoolean()
  actif?: boolean;
}

/** Filtres : GET /api/membres?societeId=…&recherche=ben */
export class ListerMembresDto extends PaginationDto {
  @IsOptional()
  @IsUUID()
  societeId?: string;

  @IsOptional()
  @IsUUID()
  siteId?: string;

  /** Recherche dans le nom, le prénom ou l'email (autocomplétion, REC-05). */
  @IsOptional()
  @IsString()
  recherche?: string;

  @IsOptional()
  @VersBooleen()
  @IsBoolean()
  actif?: boolean;
}
