import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { StatutEnvoi, TypeNotification } from '../../generated/prisma/enums.js';
import { PaginationDto } from '../../common/pagination/pagination.js';

/** Filtres de l'historique des notifications (NOT-03). Tous facultatifs. */
export class ListerNotificationsDto extends PaginationDto {
  @IsOptional()
  @IsUUID()
  siteId?: string;

  @IsOptional()
  @IsUUID()
  courrierId?: string;

  @IsOptional()
  @IsEnum(StatutEnvoi)
  statut?: StatutEnvoi;

  @IsOptional()
  @IsEnum(TypeNotification)
  type?: TypeNotification;
}

export class CompteursNotificationsDto {
  @IsOptional()
  @IsUUID()
  siteId?: string;
}
