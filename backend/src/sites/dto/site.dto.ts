import { PartialType } from '@nestjs/mapped-types';
import { IsInt, IsOptional, IsString, Matches, Max, Min, MinLength } from 'class-validator';

/** Creating a site (super administrator). The default reminder delays are created with it. */
export class CreateSiteDto {
  /** Short uppercase code, used in the internal number of the mails (e.g. TUN). */
  @Matches(/^[A-Z]{2,10}$/, {
    message: 'Le code doit contenir 2 à 10 lettres majuscules (ex. TUN).',
  })
  code: string;

  @IsString()
  @MinLength(2)
  name: string;

  @IsString()
  @MinLength(2)
  address: string;

  @IsString()
  @MinLength(2)
  city: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  pickupHours?: string;
}

/** Updating a site: every field is optional. */
export class UpdateSiteDto extends PartialType(CreateSiteDto) {}

/** Reminder delays of a site, in days (REL-05). */
export class SiteSettingsDto {
  @IsInt()
  @Min(1)
  @Max(90)
  reminder1Delay: number;

  @IsInt()
  @Min(1)
  @Max(90)
  reminder2Delay: number;

  @IsInt()
  @Min(1)
  @Max(90)
  managerAlertDelay: number;

  @IsInt()
  @Min(1)
  @Max(90)
  returnDelay: number;
}
