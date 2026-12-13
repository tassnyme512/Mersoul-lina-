import { PartialType } from '@nestjs/mapped-types';
import { IsInt, IsOptional, IsString, Matches, Max, Min, MinLength } from 'class-validator';

/** Création d'un site (super administrateur). Les délais de relance par défaut sont créés avec. */
export class CreerSiteDto {
  /** Code court en majuscules, utilisé dans le numéro interne des courriers (ex. TUN). */
  @Matches(/^[A-Z]{2,10}$/, {
    message: 'Le code doit contenir 2 à 10 lettres majuscules (ex. TUN).',
  })
  code: string;

  @IsString()
  @MinLength(2)
  nom: string;

  @IsString()
  @MinLength(2)
  adresse: string;

  @IsString()
  @MinLength(2)
  ville: string;

  @IsOptional()
  @IsString()
  telephone?: string;

  @IsOptional()
  @IsString()
  horairesRetrait?: string;
}

/** Modification d'un site : tous les champs sont facultatifs. */
export class ModifierSiteDto extends PartialType(CreerSiteDto) {}

/** Délais de relance d'un site, en jours (REL-05). */
export class ParametresSiteDto {
  @IsInt()
  @Min(1)
  @Max(90)
  delaiRelance1: number;

  @IsInt()
  @Min(1)
  @Max(90)
  delaiRelance2: number;

  @IsInt()
  @Min(1)
  @Max(90)
  delaiAlerteManager: number;

  @IsInt()
  @Min(1)
  @Max(90)
  delaiRetour: number;
}
