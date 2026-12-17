import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

/** Filter chips of the audit screen. */
export const AUDIT_CATEGORIES = ['MAIL', 'PICKUP', 'CORRECTION', 'SETTINGS', 'LOGIN'] as const;
export type AuditCategory = (typeof AUDIT_CATEGORIES)[number];

/** Audit log filters: GET /api/audit?siteId=…&entity=…&category=MAIL&page=1&size=20 */
export class ListAuditDto {
  @IsOptional()
  @IsUUID()
  siteId?: string;

  @IsOptional()
  @IsString()
  entity?: string;

  /** Group of actions: mail, pickups, corrections, settings or logins. */
  @IsOptional()
  @IsIn(AUDIT_CATEGORIES)
  category?: AuditCategory;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  size?: number;
}
