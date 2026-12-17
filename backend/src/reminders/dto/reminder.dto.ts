import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class SiteFilterDto {
  @IsOptional()
  @IsUUID()
  siteId?: string;
}

/** "Keep N more days" before proposing the return to the sender again. */
export class PostponeReturnDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(30, { message: 'On ne peut pas reporter le retour de plus de 30 jours.' })
  days: number = 5;
}
