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
import { ToBoolean } from '../../common/dto/active-filter.js';

export class CreateLocationDto {
  @IsUUID()
  siteId: string;

  /** Short code shown on the shelf label (e.g. A1, S1). Unique within a site. */
  @Matches(/^[A-Z0-9-]{1,10}$/, {
    message: 'Le code doit contenir 1 à 10 lettres majuscules, chiffres ou tirets.',
  })
  code: string;

  @IsString()
  @MinLength(2)
  label: string;

  /** Maximum number of mails the location can hold. */
  @IsInt()
  @Min(1)
  @Max(1000)
  capacity: number;
}

/** Update: a location never changes site. */
export class UpdateLocationDto extends PartialType(
  OmitType(CreateLocationDto, ['siteId'] as const),
) {
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

/** Filtres : GET /api/emplacements?siteId=… */
export class ListLocationsDto {
  @IsOptional()
  @IsUUID()
  siteId?: string;

  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  active?: boolean;
}
