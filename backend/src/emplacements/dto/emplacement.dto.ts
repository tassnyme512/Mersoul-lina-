import { OmitType, PartialType } from '@nestjs/mapped-types';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  Min,
  MinLength,
} from 'class-validator';
import { VersBooleen } from '../../common/dto/filtre-actif.js';

export class CreerEmplacementDto {
  @IsUUID()
  siteId: string;

  /** Code court affiché sur l'étiquette de l'étagère (ex. A1, S1). Unique dans un site. */
  @Matches(/^[A-Z0-9-]{1,10}$/, {
    message: 'Le code doit contenir 1 à 10 lettres majuscules, chiffres ou tirets.',
  })
  code: string;

  @IsString()
  @MinLength(2)
  libelle: string;

  /** Nombre maximum de courriers que l'emplacement peut contenir. */
  @IsInt()
  @Min(1)
  @Max(1000)
  capacite: number;
}

/** Modification : un emplacement ne change pas de site. */
export class ModifierEmplacementDto extends PartialType(
  OmitType(CreerEmplacementDto, ['siteId'] as const),
) {
  @IsOptional()
  @IsBoolean()
  actif?: boolean;
}

/** Filtres : GET /api/emplacements?siteId=… */
export class ListerEmplacementsDto {
  @IsOptional()
  @IsUUID()
  siteId?: string;

  @IsOptional()
  @VersBooleen()
  @IsBoolean()
  actif?: boolean;
}
