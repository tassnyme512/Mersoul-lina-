import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { SendStatus, NotificationType } from '../../generated/prisma/enums.js';
import { PaginationDto } from '../../common/pagination/pagination.js';

/** Notification history filters (NOT-03). All optional. */
export class ListNotificationsDto extends PaginationDto {
  @IsOptional()
  @IsUUID()
  siteId?: string;

  @IsOptional()
  @IsUUID()
  mailId?: string;

  @IsOptional()
  @IsEnum(SendStatus)
  status?: SendStatus;

  @IsOptional()
  @IsEnum(NotificationType)
  type?: NotificationType;
}

export class NotificationCountersDto {
  @IsOptional()
  @IsUUID()
  siteId?: string;
}
