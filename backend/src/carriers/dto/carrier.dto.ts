import { PartialType } from '@nestjs/mapped-types';
import { IsBoolean, IsOptional, IsString, IsUrl, MinLength } from 'class-validator';
import { ToBoolean } from '../../common/dto/active-filter.js';

export class CreateCarrierDto {
  @IsString()
  @MinLength(2)
  name: string;

  /** Address of the carrier's parcel tracking page. */
  @IsOptional()
  @IsUrl(
    { require_protocol: true },
    { message: "L'adresse de suivi doit commencer par http:// ou https://." },
  )
  trackingUrl?: string;
}

export class UpdateCarrierDto extends PartialType(CreateCarrierDto) {
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class ListCarriersDto {
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  active?: boolean;

  /** true: active and deactivated carriers together (administration screen). */
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  all?: boolean;
}
