import { PartialType } from '@nestjs/mapped-types';
import { IsBoolean, IsOptional, IsString, IsUrl, MinLength } from 'class-validator';
import { VersBooleen } from '../../common/dto/filtre-actif.js';

export class CreerTransporteurDto {
  @IsString()
  @MinLength(2)
  nom: string;

  /** Adresse de la page de suivi des colis du transporteur. */
  @IsOptional()
  @IsUrl(
    { require_protocol: true },
    { message: "L'adresse de suivi doit commencer par http:// ou https://." },
  )
  urlSuivi?: string;
}

export class ModifierTransporteurDto extends PartialType(CreerTransporteurDto) {
  @IsOptional()
  @IsBoolean()
  actif?: boolean;
}

export class ListerTransporteursDto {
  @IsOptional()
  @VersBooleen()
  @IsBoolean()
  actif?: boolean;
}
