import { IsEnum, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { IncidentStatus, IncidentType } from '../../generated/prisma/enums.js';
import { PaginationDto } from '../../common/pagination/pagination.js';

/** Declaring an incident: the mail is found by its internal number (TUN-20261203-0017). */
export class CreateIncidentDto {
  @IsString()
  @MinLength(3, { message: 'Saisissez le numéro du courrier concerné.' })
  mailNumber: string;

  @IsEnum(IncidentType)
  type: IncidentType;

  @IsString()
  @MinLength(3, { message: 'Décrivez en quelques mots ce qui s’est passé.' })
  @MaxLength(1000)
  description: string;
}

/** Closing an incident (manager or super administrator): what was done. */
export class ResolveIncidentDto {
  @IsString()
  @MinLength(3, { message: 'Expliquez en quelques mots ce qui a été fait.' })
  @MaxLength(1000)
  resolution: string;
}

/** Filters: GET /api/incidents?siteId=…&status=OPEN&page=1 */
export class ListIncidentsDto extends PaginationDto {
  @IsOptional()
  @IsUUID()
  siteId?: string;

  @IsOptional()
  @IsEnum(IncidentStatus)
  status?: IncidentStatus;
}

/** GET /api/incidents/summary?siteId=… */
export class IncidentSummaryDto {
  @IsOptional()
  @IsUUID()
  siteId?: string;
}
