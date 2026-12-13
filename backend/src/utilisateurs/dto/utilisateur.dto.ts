import { OmitType, PartialType } from '@nestjs/mapped-types';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MinLength,
} from 'class-validator';
import { Role } from '../../generated/prisma/enums.js';
import { PaginationDto } from '../../common/pagination/pagination.js';
import { VersBooleen } from '../../common/dto/filtre-actif.js';

/** Règle des mots de passe : au moins 8 caractères, dont une lettre et un chiffre. */
export const MOT_DE_PASSE = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;
export const MESSAGE_MOT_DE_PASSE =
  'Le mot de passe doit contenir au moins 8 caractères, dont une lettre et un chiffre.';

export class CreerUtilisateurDto {
  @IsString()
  @MinLength(1)
  nom: string;

  @IsString()
  @MinLength(1)
  prenom: string;

  @IsEmail()
  email: string;

  @Matches(MOT_DE_PASSE, { message: MESSAGE_MOT_DE_PASSE })
  motDePasse: string;

  @IsEnum(Role)
  role: Role;

  /** Sites auxquels l'utilisateur est affecté : au moins un (cahier des charges §2). */
  @IsArray()
  @ArrayMinSize(1, { message: 'Un utilisateur doit être affecté à au moins un site.' })
  @IsUUID('all', { each: true })
  siteIds: string[];
}

/** Modification : le mot de passe se change avec une route à part. */
export class ModifierUtilisateurDto extends PartialType(
  OmitType(CreerUtilisateurDto, ['motDePasse'] as const),
) {
  @IsOptional()
  @IsBoolean()
  actif?: boolean;
}

export class ChangerMotDePasseDto {
  @Matches(MOT_DE_PASSE, { message: MESSAGE_MOT_DE_PASSE })
  motDePasse: string;
}

/** Filtres : GET /api/utilisateurs?siteId=…&role=RECEPTIONNISTE&recherche=… */
export class ListerUtilisateursDto extends PaginationDto {
  @IsOptional()
  @IsUUID()
  siteId?: string;

  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @IsOptional()
  @IsString()
  recherche?: string;

  @IsOptional()
  @VersBooleen()
  @IsBoolean()
  actif?: boolean;
}
